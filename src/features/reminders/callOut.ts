// Gọi người dùng khi tới giờ: tiếng chuông ngắn, rung, và thông báo của máy nếu đang ở nơi khác.

let audio: AudioContext | undefined

function chime() {
  audio ??= new AudioContext()
  const start = audio.currentTime
  for (const [index, pitch] of [659, 880, 1175].entries()) {
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    const from = start + index * 0.16
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0, from)
    volume.gain.linearRampToValueAtTime(0.12, from + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.001, from + 0.7)
    tone.connect(volume).connect(audio.destination)
    tone.start(from)
    tone.stop(from + 0.75)
  }
}

export function callOut(title: string) {
  // Trình duyệt chặn âm thanh hay không cho rung thì vẫn còn thẻ trên màn hình.
  try {
    chime()
    navigator.vibrate?.([120, 80, 120])
  } catch {
    /* không có âm thanh */
  }
  if (!document.hidden || !canNotify() || Notification.permission !== 'granted') return
  try {
    const notice = new Notification(title, { body: 'Mở MIRA để trả lời “xong” hoặc “tí nữa”.', icon: '/icons/icon-192.png', tag: 'mira-reminder' })
    notice.onclick = () => {
      window.focus()
      notice.close()
    }
  } catch {
    /* trình duyệt di động không cho tạo thông báo kiểu này */
  }
}

// Trên điện thoại cần service worker mới hiện được thông báo, bản demo chưa có nên không mời bật.
export const canNotify = () => 'Notification' in window && matchMedia('(pointer: fine)').matches
