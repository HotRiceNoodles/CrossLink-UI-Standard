import type { EChartsOption } from 'echarts'
import dayjs from 'dayjs'

export interface AreaPoint {
  date: string
  value: number
}

/**
 * 详情弹窗共用的单序列面积图配置(与大屏趋势卡同一视觉语言)。
 * 单轴单序列;数据点 hover 由 ECharts tooltip 承接。
 */
export function buildAreaOption(
  points: AreaPoint[],
  color: string,
  fmt: (v: number) => string,
): EChartsOption {
  return {
    backgroundColor: 'transparent',
    grid: { left: 56, right: 16, top: 20, bottom: 28 },
    xAxis: {
      type: 'category',
      data: points.map((p) => dayjs(p.date).format('MM/DD')),
      axisLine: { lineStyle: { color: 'rgba(120,175,255,0.22)' } },
      axisLabel: { color: '#63789c', fontSize: 10 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(120,175,255,0.08)' } },
      axisLabel: { color: '#63789c', fontSize: 10, formatter: (v: number) => fmt(v) },
    },
    series: [
      {
        type: 'line',
        data: points.map((p) => p.value),
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { color, width: 2 },
        itemStyle: { color },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${color}30` },
              { offset: 1, color: `${color}00` },
            ],
          },
        },
        animationDuration: 500,
      },
    ],
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(8,15,29,0.95)',
      borderColor: 'rgba(120,200,255,0.38)',
      textStyle: { color: '#eaf2ff', fontSize: 12 },
      valueFormatter: (v: unknown) => fmt(Number(v)),
    },
  }
}
