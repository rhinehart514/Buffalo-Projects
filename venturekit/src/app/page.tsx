import Link from "next/link";
import { Button } from "@/components/ui";
import {
  Wrench,
  Calculator,
  BarChart3,
  Users,
  GraduationCap,
  Lightbulb,
  ArrowRight,
  CheckCircle,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="border-b">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-gray-900 flex items-center justify-center">
              <span className="text-white font-bold">VK</span>
            </div>
            <span className="font-semibold text-lg">VentureKit</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/signin">
              <Button variant="ghost">Sign In</Button>
            </Link>
            <Link href="/signup">
              <Button>Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 py-20 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-full text-sm text-gray-600 mb-6">
          <Lightbulb className="w-4 h-4" />
          Built for Entrepreneurship Education
        </div>
        <h1 className="text-5xl lg:text-6xl font-bold text-gray-900 mb-6 leading-tight">
          Professors Build Tools.
          <br />
          <span className="text-gray-500">Students Build Businesses.</span>
        </h1>
        <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-8">
          VentureKit empowers entrepreneurship professors to create custom
          interactive tools for their classrooms. No coding required.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link href="/signup?role=professor">
            <Button size="lg">
              I'm a Professor
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
          <Link href="/signup?role=student">
            <Button variant="outline" size="lg">
              I'm a Student
            </Button>
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="bg-gray-50 py-20">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Everything You Need to Teach Entrepreneurship
            </h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Create custom tools that match your teaching methodology. From
              business model canvases to financial calculators.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard
              icon={Wrench}
              title="Visual Canvas Builder"
              description="Create Business Model Canvas, Lean Canvas, or design your own custom visual frameworks for students."
            />
            <FeatureCard
              icon={Calculator}
              title="Financial Calculators"
              description="Build TAM/SAM/SOM calculators, unit economics tools, or any custom formula-based calculator."
            />
            <FeatureCard
              icon={BarChart3}
              title="Assessment Rubrics"
              description="Create grading rubrics with custom criteria, weight, and performance levels."
            />
            <FeatureCard
              icon={GraduationCap}
              title="Course Management"
              description="Organize tools by course and module. Track student progress across assignments."
            />
            <FeatureCard
              icon={Users}
              title="Student Submissions"
              description="Students complete tools online. Auto-save ensures no work is lost."
            />
            <FeatureCard
              icon={Lightbulb}
              title="Template Library"
              description="Start from pre-built templates or share your tools with other professors."
            />
          </div>
        </div>
      </section>

      {/* Tool Types */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-gray-900 mb-12 text-center">
            Build Any Tool You Can Imagine
          </h2>

          <div className="grid md:grid-cols-2 gap-6">
            <ToolTypeCard
              title="Business Model Canvas"
              description="The classic 9-block canvas with tooltips, hints, and expandable sections."
              features={[
                "9 interconnected blocks",
                "Educational tooltips",
                "Expand blocks for detail",
                "Auto-save progress",
              ]}
              color="bg-blue-50 border-blue-200"
            />
            <ToolTypeCard
              title="TAM/SAM/SOM Calculator"
              description="Interactive market sizing calculator with visual sliders and real-time results."
              features={[
                "Adjustable variables",
                "Real-time calculations",
                "Visual results",
                "Export-ready",
              ]}
              color="bg-green-50 border-green-200"
            />
            <ToolTypeCard
              title="Unit Economics Tool"
              description="Calculate LTV, CAC, payback period, and other key startup metrics."
              features={[
                "LTV:CAC ratio",
                "Payback period",
                "Gross margin impact",
                "Scenario modeling",
              ]}
              color="bg-purple-50 border-purple-200"
            />
            <ToolTypeCard
              title="Custom Form Builder"
              description="Drag and drop components to build any form or questionnaire."
              features={[
                "Text, number, select inputs",
                "Sliders and checkboxes",
                "Formula fields",
                "File uploads",
              ]}
              color="bg-amber-50 border-amber-200"
            />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gray-900 text-white py-20">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">
            Ready to Transform Your Classroom?
          </h2>
          <p className="text-gray-400 mb-8 text-lg">
            Join professors who are creating custom tools for their
            entrepreneurship courses.
          </p>
          <Link href="/signup">
            <Button
              size="lg"
              className="bg-white text-gray-900 hover:bg-gray-100"
            >
              Get Started Free
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between text-sm text-gray-500">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-gray-900 flex items-center justify-center">
              <span className="text-white font-bold text-xs">VK</span>
            </div>
            <span>VentureKit</span>
          </div>
          <p>Built for entrepreneurship education</p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-white p-6 rounded-xl border border-gray-200">
      <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center mb-4">
        <Icon className="w-6 h-6 text-gray-700" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600">{description}</p>
    </div>
  );
}

function ToolTypeCard({
  title,
  description,
  features,
  color,
}: {
  title: string;
  description: string;
  features: string[];
  color: string;
}) {
  return (
    <div className={`p-6 rounded-xl border ${color}`}>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 mb-4">{description}</p>
      <ul className="space-y-2">
        {features.map((feature, i) => (
          <li key={i} className="flex items-center gap-2 text-sm text-gray-700">
            <CheckCircle className="w-4 h-4 text-green-500" />
            {feature}
          </li>
        ))}
      </ul>
    </div>
  );
}
