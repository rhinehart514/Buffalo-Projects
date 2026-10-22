const repositoryUrl = "https://github.com/rhinehart514/Buffalo-Projects";
const jobsRequest = `curl --fail --silent --show-error \\
  'https://buffaloprojects.com/api/jobs?limit=5'`;
const matchRequest = `curl --fail --silent --show-error \\
  -X POST 'https://buffaloprojects.com/api/internships/match' \\
  -H 'Content-Type: application/json' \\
  -d '{"year":"junior","skills":["python","excel"],"limit":5}'`;

export function PublicDeveloperTools() {
  return (
    <section id="public-tools" className="border-b border-border">
      <div className="mx-auto max-w-[1040px] px-6 py-14 md:px-10 md:py-18">
        <h2 className="text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
          Start with public Jobs data.
        </h2>
        <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
          Read the same published openings used by Jobs. No account or API key
          is required. Keep the source and application links with each opening
          so people can confirm details with the employer.
        </p>
        <pre
          tabIndex={0}
          aria-label="Public Jobs API request"
          className="mt-6 overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-border p-6 text-sm leading-relaxed"
        >
          <code>{jobsRequest}</code>
        </pre>
        <p className="mt-4 max-w-[66ch] text-sm leading-relaxed text-foreground-secondary">
          The response includes jobs, pagination, and coverage. Follow the
          returned pagination cursor for more results and handle non-success
          responses. Coverage describes the available sources; it does not
          promise every opening in Western New York.
        </p>
        <div className="mt-6 flex flex-wrap gap-6 text-sm">
          <a className="underline underline-offset-4" href="/api/jobs?limit=5">
            Open the JSON response
          </a>
          <a
            className="underline underline-offset-4"
            href={`${repositoryUrl}/blob/main/apps/web/app/api/jobs/route.ts`}
          >
            Read the API implementation
          </a>
          <a
            className="underline underline-offset-4"
            href={`${repositoryUrl}/blob/main/docs/jobs-mcp.md`}
          >
            Connect through Jobs MCP
          </a>
        </div>
        <h2
          id="internships"
          className="mt-12 scroll-mt-24 text-[28px] font-semibold leading-[1.12] sm:text-[36px]"
        >
          Match students to internships.
        </h2>
        <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
          Send a school year and, if you like, skills, fields, and work modes.
          Get back ranked internships and early-career openings, each with the
          posting&apos;s own words for why it matched. Every field is a fixed
          option, so there is no room for a name, school, or resume, and nothing
          is stored.
        </p>
        <pre
          tabIndex={0}
          aria-label="Internship match request"
          className="mt-6 overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-border p-6 text-sm leading-relaxed"
        >
          <code>{matchRequest}</code>
        </pre>
        <div className="mt-6 flex flex-wrap gap-6 text-sm">
          <a
            className="underline underline-offset-4"
            href="/api/internships?limit=5"
          >
            Open the internships list
          </a>
          <a
            className="underline underline-offset-4"
            href="/api/internships/match"
          >
            See the profile options
          </a>
          <a
            className="underline underline-offset-4"
            href={`${repositoryUrl}/blob/main/docs/internships-api.md`}
          >
            Read how matching works
          </a>
        </div>
        <h2 className="mt-12 text-[28px] font-semibold leading-[1.12] sm:text-[36px]">
          Inspect the software. Make something with it.
        </h2>
        <p className="mt-5 max-w-[66ch] text-[15px] leading-[1.65] text-foreground-secondary">
          Buffalo Projects source is MIT-licensed. Read the code, try it
          locally, and propose improvements through the repository. Private
          projects and account data are not part of the source release.
        </p>
        <p className="mt-4 max-w-[66ch] text-sm leading-relaxed text-foreground-secondary">
          A supported independent installation and import of hosted records are
          still being developed. The authenticated network MCP also needs an
          authorization provider before it can be used.
        </p>
        <div className="mt-6 flex flex-wrap gap-6 text-sm">
          <a className="underline underline-offset-4" href={repositoryUrl}>
            Explore the source
          </a>
          <a
            className="underline underline-offset-4"
            href={`${repositoryUrl}/blob/main/LICENSE`}
          >
            Read the license
          </a>
        </div>
      </div>
    </section>
  );
}
