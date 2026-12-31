import React from "react";
import type { Hole } from "@/lib/golf/types";
import { bannerFor } from "./fx";
import { scoreName } from "./game";
import styles from "./golf.module.css";

export function Scorecard({
  course,
  scores,
  onPlayAgain,
}: {
  course: Hole[];
  scores: (number | null)[];
  onPlayAgain: () => void;
}) {
  const total = scores.reduce<number>((x, y) => x + (y ?? 0), 0);
  const par = course.reduce((x, h) => x + h.par, 0);
  return (
    <div className={styles.scorecard}>
      <table className={styles.scoreTable}>
        <caption>Scorecard</caption>
        <thead>
          <tr>
            <th scope="col">Hole</th>
            <th scope="col">Name</th>
            <th scope="col">Par</th>
            <th scope="col">Strokes</th>
            <th scope="col">Score</th>
          </tr>
        </thead>
        <tbody>
          {course.map((h, i) => {
            const n = scores[i] ?? null;
            return (
              <tr key={h.number}>
                <td>{h.number}</td>
                <td>{h.name}</td>
                <td>{h.par}</td>
                <td>{n ?? "—"}</td>
                <td style={n === null ? undefined : { color: bannerFor(n, h.par).color }}>
                  {n === null ? "—" : scoreName(n, h.par)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Total
            </th>
            <td>{par}</td>
            <td>{total}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      <button type="button" className={styles.nextPill} onClick={onPlayAgain} autoFocus>
        Play again
      </button>
    </div>
  );
}
