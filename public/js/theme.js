// 화면이 그려지기 전에 밝기를 정합니다. 번쩍임을 막으려고 따로 둡니다.
try { const t = localStorage.getItem('gotgan.theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch { /* 저장이 막힌 창 */ }
