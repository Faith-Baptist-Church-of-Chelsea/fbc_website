// The standing instructions every painter should see. Edit the words here.
export default function PainterNotes() {
  return (
    <section className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-5">
      <h2 className="text-xl font-bold text-amber-950">Before you paint</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-base text-amber-950">
        <li>
          <strong>Walls and closet interiors only.</strong> No trim or doors yet.
        </li>
        <li>
          <strong>Every room gets two full coats</strong> — cutting in and rolling, both coats.
        </li>
        <li>
          <strong>Paint:</strong> Benjamin Moore Regal eggshell, color Revere Pewter.
        </li>
        <li>
          <strong>The foyers and the auditorium must be started on a Monday</strong>, so they can be finished before Sunday.
        </li>
      </ul>
    </section>
  );
}
