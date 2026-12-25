"use client";

import { actSymbolIds } from "@/lib/beats";
import type { Act, SymbolicObject } from "@/lib/schema";
import { Bn, Icon } from "../ui";

export function SymbolTracker({ acts, symbols }: { acts: Act[]; symbols: SymbolicObject[] }) {
  const perAct = acts.map((a) => new Set(actSymbolIds(a)));
  const used = symbols.filter((s) => perAct.some((set) => set.has(s.id)));
  return (
    <section aria-labelledby="tracker-title">
      <h2 id="tracker-title" className="text-xl">Symbol tracker</h2>
      <p className="mb-3 text-muted">Where each object is seen. A strong object is planted early and comes back near the end.</p>
      {used.length === 0 ? (
        <p className="border-l-2 border-line pl-3 text-muted">No act uses an object yet. Pick or tag one inside an act and it shows up here.</p>
      ) : (
        <div role="region" aria-label="Symbol tracker table" tabIndex={0} className="relative overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="sticky left-0 z-10 w-32 min-w-32 bg-surface px-3 py-2 text-left align-bottom font-medium">Object</th>
                {acts.map((a, i) => (
                  <th key={a.id} scope="col" className="w-24 min-w-24 px-2 py-2 align-bottom font-medium text-muted">
                    <span className="block tabular-nums">{i + 1}</span>
                    <Bn className="block">{a.titleBn || a.titleEn || "Untitled"}</Bn>
                  </th>
                ))}
                <th scope="col" className="min-w-16 px-3 py-2 align-bottom font-medium text-muted">Acts</th>
              </tr>
            </thead>
            <tbody>
              {used.map((s) => (
                <tr key={s.id} className="border-b border-line last:border-0">
                  <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-2 text-left font-medium break-words">
                    <Bn>{s.name || "Unnamed object"}</Bn>
                  </th>
                  {acts.map((a, i) => (
                    <td key={a.id} className="px-2 py-2 text-center">
                      {perAct[i].has(s.id) ? (
                        <span className="inline-grid size-7 place-items-center rounded-full bg-accent/15 text-accent">
                          <Icon name="check" className="size-4" />
                          <span className="sr-only">Appears</span>
                        </span>
                      ) : (
                        <>
                          <span aria-hidden="true" className="inline-block size-1 rounded-full bg-control align-middle" />
                          <span className="sr-only">Not in this act</span>
                        </>
                      )}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-center tabular-nums">{perAct.filter((set) => set.has(s.id)).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
