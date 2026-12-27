import { AskThem, PlaceStatus } from "./PlaceParts";

import { Link } from "@/components/common/Link";
import {
  Peek,
  PeekAction,
  PeekFacts,
  PeekKeep,
  PeekNote,
} from "@/components/patterns/Peek";
import { ButtonLink } from "@/components/ui/Button";
import { displayHost } from "@/lib/displayHost";
import { SaveButton } from "@/saved/SaveButton";
import { getSellingPlace, sellingPlacePath } from "@/selling/catalog";
import {
  SELLING_FACT_FIELDS,
  SELLING_FACT_LABELS,
  SELLING_KIND_LABELS,
} from "@/selling/contracts";
import { applyLabel, statusDate, statusLine } from "@/selling/display";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** A place as it opens beside the list: where it stands, who to ask, what it takes. */
export function PlacePeek({ id }: { id: string }) {
  const place = getSellingPlace(id);
  if (!place) {
    return <PeekNote>This place is no longer on the list.</PeekNote>;
  }
  const told =
    place.answer?.source.kind === "told" ? place.answer.source : null;
  return (
    <Peek
      title={place.name}
      subtitle={place.summary}
      action={
        place.applyUrl ? (
          <PeekAction note={`Opens ${displayHost(place.applyUrl)}`}>
            <ButtonLink href={place.applyUrl} target="_blank" rel="noreferrer">
              {applyLabel(place)}
            </ButtonLink>
          </PeekAction>
        ) : undefined
      }
    >
      {/* One not taking makers isn't listed as open, so a save couldn't follow it. */}
      {place.status === "not-now" ? null : (
        <PeekKeep>
          <SaveButton opening={`place:${place.id}`} title={place.name} />
        </PeekKeep>
      )}
      <PeekFacts
        facts={[
          {
            label: "New makers",
            value: (
              <>
                <PlaceStatus status={place.status} date={statusDate(place)} />
                <br />
                {statusLine(place)}
              </>
            ),
          },
          ...(place.contacts.length
            ? [
                {
                  label: "Ask them",
                  value: <AskThem contacts={place.contacts} />,
                },
              ]
            : []),
          { label: "Kind", value: SELLING_KIND_LABELS[place.kind] },
          { label: "Where", value: place.towns.join(", ") },
          // One line per field: several facts on it read as one sentence.
          ...SELLING_FACT_FIELDS.flatMap((field) => {
            const said = place.facts.filter((fact) => fact.field === field);
            return said.length
              ? [
                  {
                    label: SELLING_FACT_LABELS[field],
                    value: said.map((fact) => fact.text).join(" "),
                  },
                ]
              : [];
          }),
        ]}
      />
      <PeekNote>
        {told
          ? `They told us on ${formatBuffaloDate(told.on)}. The rest is`
          : "Every line is"}{" "}
        from its own pages, checked {formatBuffaloDate(place.checkedAt)}.{" "}
        <Link href={sellingPlacePath(place.id)}>See the quotes</Link>
      </PeekNote>
    </Peek>
  );
}
