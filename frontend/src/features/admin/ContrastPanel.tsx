import { useId } from 'react'
import { COLOR } from '../scenes/schemaShared'
import { AA } from '../scenes/theme/readableText'
import type { ContrastReport, ContrastRole, ModeReport, RoleCheck } from '../scenes/theme/contrastReport'
import styles from './Admin.module.scss'
import scenes from './Scenes.module.scss'

export const ROLE_LABELS: Readonly<Record<ContrastRole, string>> = {
  text: 'Text',
  muted: 'Muted text',
  link: 'Link',
  button: 'Button text',
  heading1: 'Heading, first stop',
  heading2: 'Heading, second stop',
}

const ratio = (n: number) => `${n.toFixed(2)}:1`

function Swatch({ colour }: { colour: string }) {
  return <span className={scenes.dot} style={{ background: COLOR.test(colour) ? colour : 'transparent' }} aria-hidden="true" />
}

function Change({ check }: { check: RoleCheck }) {
  const text =
    check.change === 'kept' ? 'Kept' : check.change === 'nudged' ? `Nudged from ${check.own}` : `Replaced ${check.own}`
  return (
    <span className={scenes.change} data-change={check.change}>
      {text}
    </span>
  )
}

function ModeTable({ report }: { report: ModeReport }) {
  const captionId = useId()
  return (
    // the table may be wider than the panel: its scroller is a named region a keyboard can focus and scroll
    <div className={scenes.tableWrap} role="region" aria-labelledby={captionId} tabIndex={0}>
      <table className={scenes.table}>
        <caption id={captionId} className={styles.visuallyHidden}>
          {report.mode === 'light' ? 'Light' : 'Dark'} mode contrast, AA needs {AA}:1
        </caption>
        <thead>
          <tr>
            <th scope="col">Colour</th>
            <th scope="col">Painted</th>
            <th scope="col">Engine</th>
            {report.tones.map((t, i) => (
              <th scope="col" key={`${t.name}-${i}`}>
                <Swatch colour={t.colour} />
                {t.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.roles.map((r) => (
            <tr key={r.role}>
              <th scope="row">{ROLE_LABELS[r.role]}</th>
              <td>
                <Swatch colour={r.used} />
                <code>{r.used}</code>
              </td>
              <td>
                <Change check={r} />
              </td>
              {report.tones.map((_, i) => {
                // the button text sits on the accent fill, not on the page tones
                const against = r.role === 'button' ? (i === 0 ? r.against[0] : undefined) : r.against[i]
                if (!against) return <td key={i}>{r.role === 'button' ? '' : '-'}</td>
                return (
                  <td key={i} data-fails={against.ratio < AA ? '' : undefined}>
                    {r.role === 'button' ? `${ratio(against.ratio)} on the button` : ratio(against.ratio)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * The theme's contrast check (contrastReport.ts, the same maths as the server's): every text colour the engine paints
 * against every tone it sits on, in both modes, and where the engine had to step in.
 */
export function ContrastPanel({ report }: { report: ContrastReport | null }) {
  const titleId = useId()
  return (
    <section className={`${styles.panel} ${scenes.contrastMode}`} aria-labelledby={titleId}>
      <h2 id={titleId}>Contrast check</h2>
      {!report ? (
        <p className={styles.muted}>Fix the errors in the form to see the contrast check.</p>
      ) : (
        <>
          {report.unreadable ? (
            <p role="alert" className={styles.alert}>
              No text colour reads on every background in {[report.light, report.dark].filter((m) => !m.readable).map((m) => m.mode).join(' and ')} mode,
              not even black or white. The server refuses this palette: bring bg, bgAlt, surface and the background closer together.
            </p>
          ) : (
            <p className={styles.muted}>
              {report.warnings.length === 0
                ? 'Every text colour reads as the theme has it (WCAG AA, 4.5:1).'
                : `${report.warnings.length} colour(s) are adjusted by the engine so they read (marked below). The chapter stays readable.`}
            </p>
          )}
          {[report.light, report.dark].map((m) => (
            <div key={m.mode} className={scenes.contrastMode}>
              <h3>{m.mode === 'light' ? 'Light' : 'Dark'}</h3>
              <ModeTable report={m} />
            </div>
          ))}
        </>
      )}
    </section>
  )
}
