import { Doughnut } from 'react-chartjs-2'
import './index.js'

export default function SkillDoughnut({ matching = 0, missing = 0, additional = 0 }) {
  const data = {
    labels: ['Matching', 'Missing / undetected', 'Additional'],
    datasets: [
      {
        data: [matching, missing, additional],
        backgroundColor: ['#10b981', '#f59e0b', '#0ea5e9'],
        borderWidth: 0,
        hoverOffset: 6,
      },
    ],
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '68%',
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 10, padding: 16, usePointStyle: true } },
      tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.parsed}` } },
    },
  }
  return <Doughnut data={data} options={options} />
}
