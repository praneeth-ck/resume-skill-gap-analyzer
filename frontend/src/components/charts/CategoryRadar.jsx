import { Radar } from 'react-chartjs-2'
import './index.js'

export default function CategoryRadar({ categories = [] }) {
  const data = {
    labels: categories.map((item) => item.category),
    datasets: [
      {
        label: 'Coverage %',
        data: categories.map((item) => item.percentage || 0),
        backgroundColor: 'rgba(79, 70, 229, 0.15)',
        borderColor: '#4f46e5',
        pointBackgroundColor: '#4f46e5',
        borderWidth: 2,
      },
    ],
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      r: {
        beginAtZero: true,
        max: 100,
        ticks: { stepSize: 25, backdropColor: 'transparent' },
        grid: { color: '#e2e8f0' },
        pointLabels: { color: '#475569' },
      },
    },
  }
  return <Radar data={data} options={options} />
}
