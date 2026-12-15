/**
 * A share link that no longer opens: its owner turned it off (the link is
 * deleted, so this can't tell that from one copied wrong). Said plainly to
 * whoever was sent it, never "off the map".
 */
export default function ShareLinkOff() {
  return (
    <div className="mx-auto grid max-w-xl justify-items-start gap-3 px-6 py-24">
      <h1 className="text-title font-semibold">This link was turned off</h1>
      <p className="text-ink-2">
        Whoever sent it took it back, or it was copied wrong. Ask them for a
        new one.
      </p>
    </div>
  );
}
