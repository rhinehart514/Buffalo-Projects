import { Loader2, Sparkles, RefreshCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import GeminiService from '@/services/geminiService';
import type { CanvasBlockId, Workspace } from '@/types';


interface CanvasFieldProps {
  blockId: CanvasBlockId;
  title: string;
  placeholder: string;
  value: string;
  bmcData: Workspace['bmcData'];
  projectName?: string;
  projectDescription?: string;
  onChange: (value: string) => void;
}

export function CanvasField({
  blockId,
  title,
  placeholder,
  value,
  bmcData,
  projectName,
  projectDescription,
  onChange,
}: CanvasFieldProps) {
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [insight, setInsight] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);

  const otherSections = useMemo(() => {
    const entries = Object.entries(bmcData).filter(([key]) => key !== blockId);
    return Object.fromEntries(entries);
  }, [bmcData, blockId]);

  const askForHelp = async () => {
    setLoading(true);
    setRequested(true);
    try {
      const response = await GeminiService.getBMCSuggestions(
        title,
        value,
        otherSections,
        {
          ...(projectName ? { projectName } : {}),
          ...(projectDescription ? { description: projectDescription } : {}),
        }
      );

      const nextSuggestions = response.suggestions?.filter((suggestion) => suggestion.trim().length > 0);
      if (nextSuggestions && nextSuggestions.length > 0) {
        setSuggestions(nextSuggestions.slice(0, 3));
      } else if (response.text) {
        setSuggestions([response.text]);
      } else {
        setSuggestions([]);
      }

      setInsight(response.insights ?? null);

      if ((response.suggestions?.length ?? 0) === 0 && !response.text) {
        toast.info('No extra suggestions this time. Try adding more context first.');
      } else {
        toast.success('Suggestions ready. Choose one to drop into your canvas.');
      }
    } catch (error) {
      console.error(error);
      toast.error('Unable to fetch AI support right now. Try again in a minute.');
    } finally {
      setLoading(false);
    }
  };

  const replaceWithSuggestion = (suggestion: string) => {
    onChange(suggestion);
    toast.success('Updated this section with AI suggestion.');
  };

  const appendSuggestion = (suggestion: string) => {
    const trimmed = value.trim();
    const nextValue = trimmed.length > 0 ? `${trimmed}\n\n${suggestion}` : suggestion;
    onChange(nextValue);
    toast.success('Suggestion appended.');
  };

  const resetSuggestions = () => {
    setSuggestions([]);
    setInsight(null);
    setRequested(false);
  };

  return (
    <div className="space-y-3">
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={5}
        className="resize-none"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => { void askForHelp(); }}
          disabled={loading}
          className="rounded-full px-3 text-xs"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-3 w-3 animate-spin" />
              Thinking…
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-3 w-3" />
              Ask AI
            </>
          )}
        </Button>
        {requested && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => { resetSuggestions(); }}
            className="rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
          >
            <RefreshCcw className="mr-2 h-3 w-3" />
            Clear
          </Button>
        )}
      </div>

      {suggestions.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary-foreground">
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.24em]">
            <Sparkles className="h-3 w-3" />
            Suggested improvements
          </p>
          <div className="space-y-3">
            {suggestions.map((suggestion, index) => (
              <div key={`${blockId}-suggestion-${index}`} className="space-y-2 rounded-xl border border-white/10 bg-white/10 p-3">
                <p className="text-sm text-white/90">{suggestion}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-full px-3 text-xs"
                    onClick={() => replaceWithSuggestion(suggestion)}
                  >
                    Replace
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-3 text-xs"
                    onClick={() => appendSuggestion(suggestion)}
                  >
                    Append
                  </Button>
                </div>
              </div>
            ))}
          </div>
          {insight && (
            <div className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs">
              <strong className="text-white">Key insight:</strong> {insight}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default CanvasField;
