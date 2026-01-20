"use client";

import { useState, useEffect, useMemo } from "react";
import { cn } from "@/lib/utils";
import { formatCurrency, formatNumber, formatPercentage } from "@/lib/utils";
import {
  Input,
  Slider,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
} from "@/components/ui";
import {
  Calculator,
  TrendingUp,
  DollarSign,
  Users,
  Target,
  BarChart3,
} from "lucide-react";

interface Variable {
  id: string;
  name: string;
  label: string;
  type: "number" | "currency" | "percentage";
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  helpText?: string;
}

interface Formula {
  id: string;
  name: string;
  expression: string;
  description?: string;
  resultFormat?: "number" | "currency" | "percentage";
}

interface CalculatorToolProps {
  title: string;
  description?: string;
  variables: Variable[];
  formulas: Formula[];
  values?: Record<string, number>;
  onChange?: (values: Record<string, number>) => void;
  readOnly?: boolean;
  className?: string;
}

export function CalculatorTool({
  title,
  description,
  variables,
  formulas,
  values: externalValues,
  onChange,
  readOnly = false,
  className,
}: CalculatorToolProps) {
  const [values, setValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    variables.forEach((v) => {
      initial[v.name] = externalValues?.[v.name] ?? v.defaultValue ?? 0;
    });
    return initial;
  });

  useEffect(() => {
    if (externalValues) {
      setValues(externalValues);
    }
  }, [externalValues]);

  const handleValueChange = (name: string, value: number) => {
    const newValues = { ...values, [name]: value };
    setValues(newValues);
    onChange?.(newValues);
  };

  const results = useMemo(() => {
    const res: Record<string, number> = {};
    formulas.forEach((formula) => {
      try {
        // Simple expression evaluator
        let expr = formula.expression;
        // Replace variable names with values
        Object.entries(values).forEach(([key, val]) => {
          expr = expr.replace(new RegExp(`\\b${key}\\b`, "g"), String(val));
        });
        // Also replace result references
        Object.entries(res).forEach(([key, val]) => {
          expr = expr.replace(new RegExp(`\\b${key}\\b`, "g"), String(val));
        });
        // Evaluate (safe for simple math expressions)
        const result = Function(`"use strict"; return (${expr})`)();
        res[formula.id] =
          typeof result === "number" && isFinite(result) ? result : 0;
      } catch {
        res[formula.id] = 0;
      }
    });
    return res;
  }, [values, formulas]);

  const formatResult = (
    value: number,
    format?: "number" | "currency" | "percentage",
  ) => {
    switch (format) {
      case "currency":
        return formatCurrency(value);
      case "percentage":
        return formatPercentage(value);
      default:
        return formatNumber(value);
    }
  };

  return (
    <div className={cn("space-y-6", className)}>
      <div>
        <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
        {description && (
          <p className="text-sm text-gray-500 mt-1">{description}</p>
        )}
      </div>

      {/* Variables Input Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Calculator className="w-4 h-4" />
            Inputs
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {variables.map((variable) => (
            <VariableInput
              key={variable.id}
              variable={variable}
              value={values[variable.name] ?? variable.defaultValue ?? 0}
              onChange={(value) => handleValueChange(variable.name, value)}
              disabled={readOnly}
            />
          ))}
        </CardContent>
      </Card>

      {/* Results Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {formulas.map((formula) => (
              <ResultCard
                key={formula.id}
                formula={formula}
                value={results[formula.id]}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface VariableInputProps {
  variable: Variable;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

function VariableInput({
  variable,
  value,
  onChange,
  disabled,
}: VariableInputProps) {
  const formatInputValue = (val: number) => {
    if (variable.type === "percentage") {
      return val * 100;
    }
    return val;
  };

  const parseInputValue = (val: number) => {
    if (variable.type === "percentage") {
      return val / 100;
    }
    return val;
  };

  const displayValue = formatInputValue(value);
  const step = variable.step || (variable.type === "percentage" ? 0.1 : 1);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700">
          {variable.label}
        </label>
        <span className="text-sm font-semibold text-gray-900">
          {variable.type === "currency" && formatCurrency(value)}
          {variable.type === "percentage" && `${(value * 100).toFixed(1)}%`}
          {variable.type === "number" && formatNumber(value)}
        </span>
      </div>

      {variable.min !== undefined && variable.max !== undefined ? (
        <Slider
          value={displayValue}
          onChange={(val) => onChange(parseInputValue(val))}
          min={formatInputValue(variable.min)}
          max={formatInputValue(variable.max)}
          step={step}
          showValue={false}
          disabled={disabled}
        />
      ) : (
        <Input
          type="number"
          value={displayValue}
          onChange={(e) => onChange(parseInputValue(Number(e.target.value)))}
          step={step}
          disabled={disabled}
        />
      )}

      {variable.helpText && (
        <p className="text-xs text-gray-500">{variable.helpText}</p>
      )}
    </div>
  );
}

interface ResultCardProps {
  formula: Formula;
  value: number;
}

function ResultCard({ formula, value }: ResultCardProps) {
  const formatValue = () => {
    switch (formula.resultFormat) {
      case "currency":
        return formatCurrency(value);
      case "percentage":
        return formatPercentage(value);
      default:
        return formatNumber(value);
    }
  };

  const getIcon = () => {
    const name = formula.name.toLowerCase();
    if (name.includes("revenue") || name.includes("ltv")) {
      return <DollarSign className="w-5 h-5 text-green-600" />;
    }
    if (name.includes("customer") || name.includes("user")) {
      return <Users className="w-5 h-5 text-blue-600" />;
    }
    if (
      name.includes("market") ||
      name.includes("tam") ||
      name.includes("sam") ||
      name.includes("som")
    ) {
      return <Target className="w-5 h-5 text-purple-600" />;
    }
    return <TrendingUp className="w-5 h-5 text-gray-600" />;
  };

  return (
    <div className="p-4 rounded-lg bg-gray-50 border border-gray-100">
      <div className="flex items-start justify-between mb-2">
        <div className="p-2 rounded-lg bg-white shadow-sm">{getIcon()}</div>
      </div>
      <div className="space-y-1">
        <p className="text-2xl font-bold text-gray-900">{formatValue()}</p>
        <p className="text-sm font-medium text-gray-700">{formula.name}</p>
        {formula.description && (
          <p className="text-xs text-gray-500">{formula.description}</p>
        )}
      </div>
    </div>
  );
}

// Pre-built TAM/SAM/SOM Calculator
export function TAMSAMSOMCalculator({
  values,
  onChange,
  readOnly,
  className,
}: {
  values?: Record<string, number>;
  onChange?: (values: Record<string, number>) => void;
  readOnly?: boolean;
  className?: string;
}) {
  const variables: Variable[] = [
    {
      id: "total_population",
      name: "totalPopulation",
      label: "Total Target Population",
      type: "number",
      defaultValue: 1000000,
      min: 0,
      max: 10000000000,
      step: 100000,
      helpText: "Total number of potential users/customers globally",
    },
    {
      id: "avg_revenue_per_user",
      name: "avgRevenuePerUser",
      label: "Average Revenue Per User",
      type: "currency",
      defaultValue: 100,
      min: 0,
      max: 10000,
      step: 10,
      helpText: "Expected annual revenue per customer",
    },
    {
      id: "serviceable_percentage",
      name: "serviceablePercentage",
      label: "Serviceable Market %",
      type: "percentage",
      defaultValue: 0.2,
      min: 0,
      max: 1,
      step: 0.01,
      helpText: "% of TAM you can actually serve (geography, segments)",
    },
    {
      id: "realistic_capture",
      name: "realisticCapture",
      label: "Realistic Capture Rate %",
      type: "percentage",
      defaultValue: 0.05,
      min: 0,
      max: 1,
      step: 0.01,
      helpText: "% of SAM you can realistically capture (competition)",
    },
  ];

  const formulas: Formula[] = [
    {
      id: "tam",
      name: "Total Addressable Market (TAM)",
      expression: "totalPopulation * avgRevenuePerUser",
      description: "Maximum possible market size",
      resultFormat: "currency",
    },
    {
      id: "sam",
      name: "Serviceable Addressable Market (SAM)",
      expression: "tam * serviceablePercentage",
      description: "Market you can actually reach",
      resultFormat: "currency",
    },
    {
      id: "som",
      name: "Serviceable Obtainable Market (SOM)",
      expression: "sam * realisticCapture",
      description: "Realistic short-term target",
      resultFormat: "currency",
    },
  ];

  return (
    <CalculatorTool
      title="TAM/SAM/SOM Calculator"
      description="Calculate your market opportunity using the Total Addressable Market framework"
      variables={variables}
      formulas={formulas}
      values={values}
      onChange={onChange}
      readOnly={readOnly}
      className={className}
    />
  );
}

// Pre-built Unit Economics Calculator
export function UnitEconomicsCalculator({
  values,
  onChange,
  readOnly,
  className,
}: {
  values?: Record<string, number>;
  onChange?: (values: Record<string, number>) => void;
  readOnly?: boolean;
  className?: string;
}) {
  const variables: Variable[] = [
    {
      id: "monthly_arpu",
      name: "monthlyArpu",
      label: "Monthly ARPU",
      type: "currency",
      defaultValue: 50,
      min: 0,
      max: 1000,
      step: 5,
      helpText: "Average revenue per user per month",
    },
    {
      id: "avg_lifespan_months",
      name: "avgLifespanMonths",
      label: "Customer Lifespan (months)",
      type: "number",
      defaultValue: 24,
      min: 1,
      max: 120,
      step: 1,
      helpText: "Average months a customer stays",
    },
    {
      id: "marketing_spend",
      name: "marketingSpend",
      label: "Monthly Marketing Spend",
      type: "currency",
      defaultValue: 10000,
      min: 0,
      max: 1000000,
      step: 1000,
    },
    {
      id: "new_customers",
      name: "newCustomers",
      label: "New Customers per Month",
      type: "number",
      defaultValue: 100,
      min: 1,
      max: 10000,
      step: 10,
    },
    {
      id: "gross_margin",
      name: "grossMargin",
      label: "Gross Margin",
      type: "percentage",
      defaultValue: 0.7,
      min: 0,
      max: 1,
      step: 0.05,
    },
  ];

  const formulas: Formula[] = [
    {
      id: "ltv",
      name: "Customer Lifetime Value (LTV)",
      expression: "monthlyArpu * avgLifespanMonths * grossMargin",
      description: "Total value of a customer",
      resultFormat: "currency",
    },
    {
      id: "cac",
      name: "Customer Acquisition Cost (CAC)",
      expression: "marketingSpend / newCustomers",
      description: "Cost to acquire one customer",
      resultFormat: "currency",
    },
    {
      id: "ltv_cac_ratio",
      name: "LTV:CAC Ratio",
      expression: "ltv / cac",
      description: "Target: 3:1 or higher",
      resultFormat: "number",
    },
    {
      id: "payback_months",
      name: "CAC Payback Period",
      expression: "cac / (monthlyArpu * grossMargin)",
      description: "Months to recover CAC",
      resultFormat: "number",
    },
  ];

  return (
    <CalculatorTool
      title="Unit Economics Calculator"
      description="Analyze your customer economics - LTV, CAC, and payback period"
      variables={variables}
      formulas={formulas}
      values={values}
      onChange={onChange}
      readOnly={readOnly}
      className={className}
    />
  );
}
