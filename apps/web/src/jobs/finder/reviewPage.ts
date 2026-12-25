/**
 * One self-contained page, for a phone, of sources waiting for a person. Each
 * employer shows what would publish beside its own page; the person leaves it
 * on or turns it off, and copies one line back.
 */
import type { GateResult, SourceDefinition } from "./gate";

const ESCAPES = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
]);

const CLEAN = /^Passed every check\./u;

function escape(value: string): string {
  return value.replace(
    /[&<>"']/gu,
    (character) => ESCAPES.get(character) ?? "",
  );
}

function link(url: string | null, text: string): string {
  return url && /^https?:\/\//iu.test(url)
    ? `<a href="${escape(url)}" rel="noopener noreferrer" target="_blank">${escape(text)}</a>`
    : escape(text);
}

type Entry = { definition: SourceDefinition; result: GateResult };

function employer({ definition, result }: Entry): string {
  const { source } = definition;
  const clean = result.reasons.some((reason) => CLEAN.test(reason));
  const id = `use-${escape(source.sourceId)}`;
  const jobs = result.jobs.map(
    (job) => `<li><p class="title">${link(job.url, job.title)}</p>
<p class="meta">${escape(job.place)}${job.pay ? ` · ${escape(job.pay)}` : ""}</p>
${job.quote ? `<blockquote>${escape(job.quote)}</blockquote>` : '<p class="meta">The posting has no description.</p>'}</li>`,
  );
  const rest = result.wnyPostings - result.jobs.length;
  const doubts = clean
    ? ""
    : `<ul class="why">${result.reasons.map((reason) => `<li>${escape(reason)}</li>`).join("")}</ul>`;
  return `<section>
<div class="head"><h2>${escape(source.organization)}</h2>
<label for="${id}"><input type="checkbox" id="${id}" value="${escape(source.sourceId)}"${clean ? " checked" : ""}><span class="on">Publish</span><span class="off">Leave out</span></label></div>
<p>${link(source.sourceUrl, "Their careers page")}</p>
${doubts}
<details><summary>${result.wnyPostings} ${result.wnyPostings === 1 ? "job" : "jobs"} we would show</summary>
${jobs.length > 0 ? `<ul class="jobs">${jobs.join("\n")}</ul>` : "<p>Nothing today.</p>"}
${rest > 0 ? `<p class="meta">And ${rest} more.</p>` : ""}</details>
</section>`;
}

const STYLE = `
/* The system's own colors: this file is opened outside the site. */
:root{color-scheme:light dark;--bg:Canvas;--ink:CanvasText;--soft:color-mix(in srgb,CanvasText 68%,Canvas);--line:color-mix(in srgb,CanvasText 18%,Canvas);--blue:LinkText;--on-blue:Canvas}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
main{max-width:44rem;margin:0 auto;padding:24px 16px 120px}
h1{font-size:34px;line-height:1.05;margin:0 0 8px}h2{font-size:19px;line-height:1.25;margin:0}
p{margin:4px 0}a{color:var(--blue)}
section{border-top:1px solid var(--line);padding:16px 0}
.head{display:flex;gap:12px;align-items:center;justify-content:space-between}
label{flex:none;position:relative;display:inline-flex;align-items:center;min-height:44px;cursor:pointer}
input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
label span{padding:8px 16px;border-radius:99px;border:1px solid var(--line);font-weight:600;font-size:15px}
.on{background:var(--blue);border-color:var(--blue)!important;color:var(--on-blue)}
input:not(:checked)~.on,input:checked~.off{display:none}
input:focus-visible~span,button:focus-visible,summary:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
summary{min-height:44px;display:list-item;padding:10px 0;cursor:pointer}
.jobs{list-style:none;padding:0;margin:0}.jobs>li{border-top:1px solid var(--line);padding:10px 0}
.title{font-weight:600}.meta,.why{color:var(--soft);font-size:15px}.why{padding-left:20px;margin:8px 0}
blockquote{margin:6px 0 0;font-size:15px;color:var(--soft)}
footer{position:fixed;inset:auto 0 0;background:var(--bg);border-top:1px solid var(--line);padding:12px 16px}
footer div{max-width:44rem;margin:0 auto;display:flex;gap:12px;align-items:center;justify-content:space-between}
button{flex:none;min-height:44px;padding:0 20px;border:0;border-radius:99px;background:var(--blue);color:var(--on-blue);font:600 16px system-ui,sans-serif}
textarea{width:100%;height:96px;font-size:16px}`;

/** Remembers each choice, and copies the answer as one line to send back. */
const SCRIPT = `{
const boxes=[...document.querySelectorAll('input')],count=document.getElementById('count'),copy=document.getElementById('copy'),out=document.getElementById('answer');
let kept={};try{kept=JSON.parse(localStorage.getItem('source-review')||'{}')}catch{}
const tell=()=>{count.textContent=boxes.filter(b=>b.checked).length+' of '+boxes.length+' to publish'};
for(const b of boxes){if(b.value in kept)b.checked=kept[b.value];b.addEventListener('change',()=>{kept[b.value]=b.checked;try{localStorage.setItem('source-review',JSON.stringify(kept))}catch{}tell()})}
copy.addEventListener('click',async()=>{const off=boxes.filter(b=>!b.checked).map(b=>b.value),on=boxes.filter(b=>b.checked).map(b=>b.value);
const text='Publish these '+on.length+': '+on.join(',')+(off.length?'\\nLeave out: '+off.join(','):'');
try{await navigator.clipboard.writeText(text);copy.textContent='Copied, now paste it to me'}catch{out.hidden=false;out.value=text;out.select()}});
tell()}`;

export function renderReviewPage(
  entries: readonly Entry[],
  generatedAt: string,
): string {
  const waiting = entries.filter((entry) => entry.result.outcome === "review");
  const checked = `Checked ${escape(generatedAt.slice(0, 16).replace("T", " "))} UTC.`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Employers to approve</title>
<meta name="claude:search" content="A phone checklist of employers whose jobs were read from their own careers pages. Each one shows the jobs that would be published with a quote from the page; switch an employer to publish or leave out, then copy the answer.">
<style>${STYLE}</style></head><body><main>
<h1>Employers to approve</h1>
<p>We read these jobs off each employer's own page. Tap an employer to leave it out, then copy your answer. ${checked}</p>
${waiting.map(employer).join("\n") || "<p>Nothing is waiting.</p>"}
</main>
<footer><div><span id="count" aria-live="polite"></span><button id="copy" type="button">Copy answer</button></div><textarea id="answer" aria-label="Your answer" hidden></textarea></footer>
<script>${SCRIPT}</script></body></html>
`;
}
