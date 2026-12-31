import { lazy, Suspense, type ComponentProps } from 'react'
import type { BentoLineChart } from '@/components/charts/BentoLineChart'

const Chart = lazy(() =>
  import('@/components/charts/BentoLineChart').then((m) => ({ default: m.BentoLineChart })),
)

/**
 * Line chart for the home page: the chart library is the heaviest part of the app, so
 * the page shows first and the curve fills its reserved place right after.
 */
export function LazyLineChart(props: ComponentProps<typeof BentoLineChart>) {
  return (
    <Suspense fallback={<div style={{ height: props.height ?? 175 }} aria-hidden="true" />}>
      <Chart {...props} />
    </Suspense>
  )
}
