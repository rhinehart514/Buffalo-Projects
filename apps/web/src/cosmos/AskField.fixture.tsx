import { AskField } from "@/components/patterns/AskField";
import { PageCover, PageSheet } from "@/components/patterns/PageHead";
import { Button } from "@/components/ui/Button";
import { ArrowUp } from "@/icons";

/** The one question on the night, as home and Start a project ask it. */
export default (
  <>
    <PageCover title="Start a project">
      <AskField
        id="fixture-ask"
        name="idea"
        label="What you’re building"
        action="/projects"
        onSubmit={(event) => event.preventDefault()}
        placeholder="What are you building?"
        button={
          <Button type="submit" size="icon" aria-label="Go">
            <ArrowUp size={21} aria-hidden="true" />
          </Button>
        }
      />
    </PageCover>
    <PageSheet>What you say opens here.</PageSheet>
  </>
);
