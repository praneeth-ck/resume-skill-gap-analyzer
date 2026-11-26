import { Bar } from 'react-chartjs-2'
import './index.js'

export default function CategoryBar({ categories = [] }) {
  const data = {
    labels: categories.map((item) => item.category),
    datasets: [
      {
        label: 'Matched',
        data: categories.map((item) => item.matched || 0),
        backgroundColor: '#4f46e5',
        borderRadius: 6,
        maxBarThickness: 28,
      },
      {
        label: 'Missing / undetected',
        data: categories.map((item) => item.missing || 0),
        backgroundColor: '#fbbf24',
        borderRadius: 6,
        maxBarThickness: 28,
      },
    ],
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } } },
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { maxRotation: 30 } },
      y: { stacked: true, beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f1f5f9' } },
    },
  }
  return <Bar data={data} options={options} />
}
