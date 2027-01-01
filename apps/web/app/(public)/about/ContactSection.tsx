import { Link } from "@/components/common/Link";
import { DetailSection } from "@/components/patterns/Detail";
import { SITE_CONTACT_EMAIL } from "@/lib/siteIdentity";

/** How to reach us, and the four things people write about. */
export function ContactSection() {
  return (
    <DetailSection id="contact" title="Write to us">
      <p>
        <a className="text-link" href={`mailto:${SITE_CONTACT_EMAIL}`}>
          {SITE_CONTACT_EMAIL}
        </a>
      </p>
      <dl className="grid max-w-(--page-measure) gap-4">
        <div>
          <dt className="font-medium text-ink">A listing is wrong</dt>
          <dd>
            Send the link and what changed. Every job and event links to its
            original source, so you can check there first.
          </dd>
        </div>
        <div>
          <dt className="font-medium text-ink">Take a listing down</dt>
          <dd>
            Employers can ask us to stop showing their jobs. Email from your
            company’s domain.
          </dd>
        </div>
        <div>
          <dt className="font-medium text-ink">Your account</dt>
          <dd>You can ask us to delete it at any time.</dd>
        </div>
        <div>
          <dt className="font-medium text-ink">API, MCP and ChatGPT</dt>
          <dd>
            They are free and public facts need no key:{" "}
            <Link className="text-link" href="/developers">
              how to connect
            </Link>
            . If an answer is wrong, send the question you asked and what came
            back.
          </dd>
        </div>
      </dl>
    </DetailSection>
  );
}
