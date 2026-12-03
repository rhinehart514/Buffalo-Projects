import { FormPage } from "@/components/patterns/FormPage";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";

/** The Form layout as adding an organization uses it. */
export default (
  <FormPage
    step={{ at: 1, of: 3 }}
    title="Add an organization"
    lede="We check every request before it goes public."
  >
    <Field.Root>
      <Field.Label>Name</Field.Label>
      <Input placeholder="Dynabrade" />
    </Field.Root>
    <Button className="mt-6">Continue</Button>
  </FormPage>
);
