import { RecordActions } from "@/components/patterns/RecordActions";
import { Button } from "@/components/ui/Button";

export default {
  Job: (
    <RecordActions
      primary={<Button>Apply at Moog ↗</Button>}
      note="Opens moog.wd5.myworkdayjobs.com"
      save={<Button variant="secondary">Save</Button>}
      send={<Button variant="secondary">Send to someone</Button>}
      project={<Button variant="secondary">Add to a project</Button>}
    >
      <Button variant="ghost">Ask if it’s still open</Button>
    </RecordActions>
  ),
  "No outside link": (
    <RecordActions save={<Button variant="secondary">Save</Button>} />
  ),
};
