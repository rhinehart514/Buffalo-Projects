import { createHash } from "node:crypto";

import { z } from "zod";

import { acquireSource } from "../regionalDiscovery/acquire";

import {
  opportunitySchema,
  type ActionOpportunity,
  type StarterArtifact,
  type StarterContext,
  type OpportunityVerification,
} from "./contracts";
import { verifyOpportunity } from "./verification";

import { PUBLIC_EDITORIAL } from "@/tokens/semantic/colors";

interface ArtifactOptions {
  acquire?: typeof acquireSource;
  now?: () => number;
  verify?: (opportunity: ActionOpportunity) => Promise<OpportunityVerification>;
}
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ] ?? char,
  );
const scriptJson = <T>(value: T) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
function safeUrl(value: string): string {
  const url = new URL(value);
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) {
    throw new Error("Starter source URL is invalid");
  }
  return url.href;
}

/** Generates a useful, editable local artifact from checked evidence. The file
 * has no external scripts, outbound actions, account access or submission path. */
export async function createStarterArtifact(
  input: ActionOpportunity,
  context: StarterContext = {},
  options: ArtifactOptions = {},
): Promise<StarterArtifact> {
  const opportunity = opportunitySchema.parse(input);
  const generatedAt = new Date((options.now ?? Date.now)()).toISOString();
  const verification = await (
    options.verify ??
    ((item) =>
      verifyOpportunity(item, { acquire: options.acquire, now: options.now }))
  )(opportunity);
  if (verification.status !== "verified") {
    throw new Error(
      "Current opportunity evidence could not be verified. No starter was created.",
    );
  }
  const datasets = await Promise.all(
    opportunity.starter.datasets.map(async (dataset) => {
      const source = opportunity.sources.find(
        (item) => item.id === dataset.sourceId,
      );
      if (!source) {
        throw new Error("Dataset lacks a checked evidence source");
      }
      const sourceUrl = safeUrl(dataset.url);
      const sourceOrigin = new URL(source.url).origin;
      if (new URL(sourceUrl).origin !== sourceOrigin) {
        throw new Error("Dataset must use the verified publisher origin");
      }
      const response = await (options.acquire ?? acquireSource)(sourceUrl, {
        timeoutMs: 15000,
        maxBytes: 160_000,
      });
      if (response.status !== "ok" || !response.body) {
        throw new Error(
          "Current aggregate data is unavailable. No empty starter was substituted.",
        );
      }
      const parsed = z
        .array(
          z.record(
            z.string(),
            z.union([z.string(), z.number(), z.boolean(), z.null()]),
          ),
        )
        .min(1)
        .max(300)
        .safeParse(JSON.parse(response.body));
      if (!parsed.success) {
        throw new Error(
          "Starter data must contain between 1 and 300 aggregate rows with primitive values",
        );
      }
      const rows = parsed.data.map((raw) =>
        Object.fromEntries(
          dataset.columns.map((column) => [
            column.key,
            String(raw[column.key] ?? "").slice(0, 500),
          ]),
        ),
      );
      return {
        ...dataset,
        url: sourceUrl,
        rows,
        observedAt: response.observedAt,
      };
    }),
  );
  const state = {
    title: (context.projectTitle ?? opportunity.title).slice(0, 200),
    description: (context.projectDescription ?? "").slice(0, 10000),
    answers: Object.fromEntries(
      Object.entries(context.answers ?? {})
        .slice(0, 25)
        .map(([key, value]) => [key, String(value).slice(0, 6000)]),
    ),
    questions: opportunity.starter.questions,
    datasets,
    generatedAt,
    opportunityId: opportunity.id,
  };
  const sources = opportunity.sources
    .map(
      (source) =>
        `<li><a href="${escape(safeUrl(source.url))}" rel="noreferrer">${escape(source.label)}</a>${source.license ? ` · ${escape(source.license)}` : ""}<ul>${source.facts.map((fact) => `<li>${escape(fact)}</li>`).join("")}</ul></li>`,
    )
    .join("");
  const content = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; img-src 'none'; base-uri 'none'; form-action 'none'"><title>${escape(state.title)} — working starter</title><style>body{font:16px/1.6 system-ui,sans-serif;color:${PUBLIC_EDITORIAL.ink};background:${PUBLIC_EDITORIAL.canvas};margin:0}main{max-width:960px;margin:auto;padding:32px 20px 72px}h1{font-size:clamp(28px,5vw,42px);line-height:1.15}h2{margin-top:36px}input,textarea,button,select{font:inherit;box-sizing:border-box}input,textarea,select{padding:10px;border:1px solid ${PUBLIC_EDITORIAL.line};background:${PUBLIC_EDITORIAL.surface};color:${PUBLIC_EDITORIAL.ink};border-radius:4px;max-width:100%}textarea{display:block;width:100%;min-height:100px}label{display:block;margin:18px 0 6px;font-weight:600}button{padding:10px 16px;background:${PUBLIC_EDITORIAL.accent};color:${PUBLIC_EDITORIAL.accentInk};border:0;border-radius:4px;cursor:pointer;margin:8px 8px 8px 0}button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid ${PUBLIC_EDITORIAL.accentText};outline-offset:3px}.notice{border:1px solid ${PUBLIC_EDITORIAL.status.warning};background:${PUBLIC_EDITORIAL.canvasSubtle};padding:14px 18px}.scroll{overflow:auto}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px;border-bottom:1px solid ${PUBLIC_EDITORIAL.line};vertical-align:top}th{font-size:14px}small,.muted{color:${PUBLIC_EDITORIAL.muted}}.budget input{width:100%}#status{min-height:24px}a{color:${PUBLIC_EDITORIAL.accentText}}</style></head><body><main><p class="muted">BUFFALO PROJECTS · WORKING STARTER · ${escape(generatedAt)}</p><h1>${escape(opportunity.title)}</h1><p>${escape(opportunity.expectedOutput)}</p><div class="notice">${opportunity.origin === "published-offer" ? "Preparation only. This file does not establish eligibility, certify facts or submit an application." : "A Buffalo Projects build invitation. The source supports the data; demand and the usefulness of your solution still need validation."} No work is sent anywhere. Download your notes before closing this file.</div><h2>Your project</h2><label for="project-title">Working project name</label><input id="project-title" style="width:100%"><label for="project-description">What you are actually making</label><textarea id="project-description"></textarea><section id="datasets"></section><h2>Work through the evidence</h2><div id="questions"></div>${opportunity.starter.kind === "application-workbook" ? '<h2>Draft budget</h2><p>Use real quotes or clearly marked estimates. No organizational finances are filled in for you.</p><div class="scroll"><table class="budget"><thead><tr><th scope="col">Item / evidence</th><th scope="col">Quantity</th><th scope="col">Unit cost</th><th scope="col">Total</th><th scope="col">Action</th></tr></thead><tbody id="budget"></tbody></table></div><button id="add-budget" type="button">Add budget line</button><button id="download-budget" type="button">Download budget CSV</button><p id="budget-total" aria-live="polite"></p>' : ""}<h2>Facts and things to verify</h2><h3>Evidence</h3><ul>${sources}</ul><h3>Hypotheses — not established</h3><ul>${opportunity.hypotheses.map((text) => `<li>${escape(text)}</li>`).join("")}</ul><h3>Constraints and next checks</h3><ul>${[...opportunity.eligibility, ...opportunity.constraints, ...opportunity.starter.notes].map((text) => `<li>${escape(text)}</li>`).join("")}</ul><button type="button" id="download-notes">Download my working notes</button><p id="status" role="status"></p><small>This file works offline after generation. Data is a captured aggregate, not a live service or a verified outcome. Keep sensitive applicant information in your own controlled storage.</small></main><script type="application/json" id="starter-state">${scriptJson(state)}</script><script>
'use strict';
const state=JSON.parse(document.getElementById('starter-state').textContent);
const title=document.getElementById('project-title'),description=document.getElementById('project-description');title.value=state.title;description.value=state.description;
const status=document.getElementById('status');
function download(name,type,text){const url=URL.createObjectURL(new Blob([text],{type}));const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Downloaded '+name+'. Your work was not submitted or sent.';}
function csvValue(value){let text=String(value);if(/^[\\t\\r\\n]|^[\\s\\x00-\\x1f\\x7f-\\x9f]*[=+@-]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}
function csv(rows){return rows.map(row=>row.map(csvValue).join(',')).join('\\r\\n');}
state.questions.forEach((question,index)=>{const label=document.createElement('label');label.htmlFor='answer-'+index;label.textContent=question;const input=document.createElement('textarea');input.id=label.htmlFor;input.dataset.question=question;input.maxLength=Number(/\\((\\d+) characters\\)/.exec(question)?.[1]||6000);input.value=state.answers[question]||'';document.getElementById('questions').append(label,input);});
state.datasets.forEach((dataset,index)=>{const section=document.createElement('section'),heading=document.createElement('h2'),note=document.createElement('p'),label=document.createElement('label'),filter=document.createElement('input'),table=document.createElement('table'),thead=document.createElement('thead'),tbody=document.createElement('tbody'),wrap=document.createElement('div'),count=document.createElement('p'),button=document.createElement('button');heading.textContent=dataset.label;note.textContent=dataset.description+' Captured '+dataset.observedAt;label.htmlFor='filter-'+index;label.textContent='Filter the captured rows';filter.id=label.htmlFor;filter.type='search';wrap.className='scroll';const tr=document.createElement('tr');dataset.columns.forEach(column=>{const th=document.createElement('th');th.scope='col';th.textContent=column.label;tr.append(th);});thead.append(tr);table.append(thead,tbody);wrap.append(table);function filtered(){const query=filter.value.toLowerCase();return dataset.rows.filter(row=>dataset.columns.some(column=>String(row[column.key]).toLowerCase().includes(query)));}function render(){const rows=filtered();tbody.replaceChildren();rows.forEach(row=>{const tr=document.createElement('tr');dataset.columns.forEach(column=>{const td=document.createElement('td');td.textContent=row[column.key];tr.append(td);});tbody.append(tr);});count.textContent=rows.length+' of '+dataset.rows.length+' captured rows';}filter.addEventListener('input',render);button.type='button';button.textContent='Download filtered aggregate CSV';button.addEventListener('click',()=>download('aggregate-'+index+'.csv','text/csv',csv([dataset.columns.map(column=>column.label),...filtered().map(row=>dataset.columns.map(column=>row[column.key]))])));section.append(heading,note,label,filter,count,wrap,button);document.getElementById('datasets').append(section);render();});
function budgetRows(){return [...document.querySelectorAll('#budget tr')].map(row=>{const fields=row.querySelectorAll('input');return [fields[0].value,fields[1].value,fields[2].value,(Number(fields[1].value)*Number(fields[2].value)).toFixed(2)];});}
function updateBudget(){const total=budgetRows().reduce((sum,row)=>sum+Number(row[3]),0);document.getElementById('budget-total').textContent='Draft total: $'+total.toFixed(2)+' — confirm every amount before applying.';}
function addBudget(){const row=document.createElement('tr');['Description and quote source','Quantity','Unit cost'].forEach((label,index)=>{const cell=document.createElement('td'),input=document.createElement('input');input.setAttribute('aria-label',label);input.type=index?'number':'text';if(index){input.min='0';input.max='1000000000';input.step='0.01';input.value=index===1?'1':'0';}input.addEventListener('input',()=>{row.querySelector('output').value=(Number(row.querySelectorAll('input')[1].value)*Number(row.querySelectorAll('input')[2].value)).toFixed(2);updateBudget();});cell.append(input);row.append(cell);});const totalCell=document.createElement('td'),output=document.createElement('output');output.value='0.00';totalCell.append(output);row.append(totalCell);const removeCell=document.createElement('td'),remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.addEventListener('click',()=>{row.remove();updateBudget();});removeCell.append(remove);row.append(removeCell);document.getElementById('budget').append(row);updateBudget();}
if(document.getElementById('add-budget')){document.getElementById('add-budget').addEventListener('click',addBudget);document.getElementById('download-budget').addEventListener('click',()=>download('draft-budget.csv','text/csv',csv([['Item / evidence','Quantity','Unit cost','Total'],...budgetRows()])));addBudget();}
document.getElementById('download-notes').addEventListener('click',()=>{const answers=[...document.querySelectorAll('[data-question]')].map(input=>'## '+input.dataset.question+'\\n'+(input.value||'[Not yet supplied]')).join('\\n\\n');const budget=document.getElementById('budget')?'\\n\\n## Draft budget\\n'+csv([['Item / evidence','Quantity','Unit cost','Total'],...budgetRows()]):'';const sources=state.datasets.map(item=>item.url).join('\\n');download('working-notes.md','text/markdown','# '+title.value+'\\n\\n'+description.value+'\\n\\nCaptured '+state.generatedAt+'\\n\\n'+answers+budget+'\\n\\n## Data acquisition URLs\\n'+sources+'\\n\\nDraft only. Facts, permissions, demand and outcomes require verification.');});
</script></body></html>`;
  if (Buffer.byteLength(content, "utf8") > 280_000) {
    throw new Error("Starter exceeds the bounded artifact size");
  }
  return {
    filename: `${opportunity.id}-starter.html`,
    mimeType: "text/html; charset=utf-8",
    content,
    sha256: createHash("sha256").update(content).digest("hex"),
    generatedAt,
    sourceIds: opportunity.sources.map((source) => source.id),
  };
}
