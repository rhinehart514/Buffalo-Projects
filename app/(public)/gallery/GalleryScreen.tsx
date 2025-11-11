"use client";

import { Calendar, Rocket } from "lucide-react";
import { useRouter } from "next/navigation";

import { FadeIn } from "@/components/motion";
import { Button } from "@/components/unified";
import { cn } from "@/lib/utils";
import { headingStyles, bodyStyles } from "@/styles/typography";

export function GalleryScreen() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-32">
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-gradient-to-br from-blue-600/10 to-purple-500/10 rounded-full blur-3xl animate-pulse" />
      </div>

      <FadeIn>
        <div className="max-w-3xl mx-auto text-center relative z-10">
          {/* Icon */}
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-blue-500/20 to-blue-600/20 border border-blue-500/30 mb-8">
            <Rocket className="w-10 h-10 text-blue-400" />
          </div>

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500/20 to-blue-600/20 rounded-full border border-blue-500/50 mb-8 backdrop-blur-sm">
            <Calendar className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-semibold text-blue-200 tracking-wide">
              COMING SOON
            </span>
          </div>

          {/* Heading */}
          <h1
            className={cn(
              headingStyles({ level: "hero", weight: "bold", align: "center" }),
              "mb-6",
            )}
          >
            Community Gallery
            <br />
            <span className="bg-gradient-to-r from-blue-400 via-blue-500 to-purple-500 bg-clip-text text-transparent">
              Opening Soon
            </span>
          </h1>

          {/* Description */}
          <p
            className={cn(
              bodyStyles({ variant: "lead", align: "center" }),
              "mb-4 max-w-2xl mx-auto",
            )}
          >
            The Buffalo Projects gallery will be active over the coming weeks.
          </p>

          <p
            className={cn(
              bodyStyles({ variant: "base", align: "center" }),
              "mb-12 text-muted-foreground max-w-xl mx-auto",
            )}
          >
            Projects pushed to public will be made visible here when the gallery
            fully opens. In the meantime, start building your project and
            publish when you&rsquo;re ready.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
            <Button
              variant="primary"
              size="lg"
              onClick={() => router.push("/local")}
              className="w-full sm:w-auto"
            >
              Start Building Now →
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => router.push("/")}
              className="w-full sm:w-auto"
            >
              Back to Home
            </Button>
          </div>

          {/* Info Box */}
          <div className="mt-16 p-6 rounded-lg border border-blue-500/20 bg-blue-500/5 backdrop-blur-sm">
            <p
              className={cn(
                bodyStyles({ variant: "caption" }),
                "text-blue-200/80",
              )}
            >
              💡 <strong className="text-blue-100">Tip:</strong> You can create
              projects now and publish them anytime. When the gallery opens, all
              published projects will automatically appear here.
            </p>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}
