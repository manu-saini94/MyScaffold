// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Postmark, Stamp } from './Marks'

describe('postcard marks', () => {
  it('rendered stamp and postmark carry no literal fill or stroke colours', () => {
    const { container } = render(
      <>
        <Stamp />
        <Postmark place="Paris" date="02 MAR 2019" />
      </>,
    )
    const allowed = /^(none|currentColor|url\(.*\)|var\(.*\))$/
    const paints = [...container.querySelectorAll('*')].flatMap((el) =>
      ['fill', 'stroke', 'stop-color', 'color', 'style'].flatMap((a) => (el.hasAttribute(a) ? [el.getAttribute(a) ?? ''] : [])),
    )
    expect(paints.filter((v) => !allowed.test(v))).toEqual([])
    expect(container.querySelectorAll('svg')).toHaveLength(2)
  })
})
