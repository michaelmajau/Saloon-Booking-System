export const BUSINESS = 'Michaels Studio'
export const permissions = { earnings: true, payments: true, cancel: true, notes: true, contact: false } as const
export const kenyaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' })
export const today = kenyaDate.format(new Date())
export const dateAt = (date: string) => new Date(`${date}T12:00:00+03:00`)
export const shiftDay = (date: string, amount: number) => kenyaDate.format(new Date(dateAt(date).getTime() + amount * 86400000))
export const weekStart = (date: string) => shiftDay(date, -((dateAt(date).getUTCDay() + 6) % 7))
export const formatDay = (date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => dateAt(date).toLocaleDateString('en-GB', { ...options, timeZone: 'Africa/Nairobi' })
export const cash = (amount: number) => `KES ${amount.toLocaleString('en-KE', { maximumFractionDigits: 0 })}`
export const mins = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
export const asTime = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
export const showTime = (time: string) => `${Number(time.slice(0, 2)) % 12 || 12}:${time.slice(3)} ${Number(time.slice(0, 2)) < 12 ? 'AM' : 'PM'}`
export const demoTime = '10:45'

export const services = [
  { name: 'Classic haircut', category: 'Barbering', duration: 45, price: 1500, description: 'A tailored cut, clean neckline and signature finish.' },
  { name: 'Beard grooming', category: 'Barbering', duration: 30, price: 500, description: 'Detailed beard shaping, line-up and conditioning.' },
  { name: 'Hair treatment', category: 'Hair care', duration: 60, price: 2000, description: 'A nourishing scalp and hair treatment with a restorative finish.' },
  { name: 'Haircut & beard trim', category: 'Barbering', duration: 60, price: 2000, description: 'A complete grooming session with a haircut and precision beard trim.' },
]
export const customers = [
  { name: 'James Kariuki', initials: 'JK', color: 'bg-[#f2e4dd] text-[#733c31]', preference: 'Low fade, natural finish', note: 'Prefers a low fade with a little length on top.' },
  { name: 'David Otieno', initials: 'DO', color: 'bg-[#e8ebe4] text-[#405c43]', preference: 'Classic taper', note: 'Avoid heavily fragranced styling products.' },
  { name: 'Kevin Ochieng', initials: 'KO', color: 'bg-[#eee6f4] text-[#614475]', preference: 'Beard line-up', note: 'Keep the beard full around the chin.' },
  { name: 'Peter Mwangi', initials: 'PM', color: 'bg-[#f2e7d3] text-[#694d25]', preference: 'Textured cut', note: 'Prefers a matte finish.' },
  { name: 'Samuel Njoroge', initials: 'SN', color: 'bg-[#e5ebf0] text-[#425872]', preference: 'Hydrating treatment', note: 'Sensitive scalp; check water temperature before treatment.' },
  { name: 'Daniel Kiptoo', initials: 'DK', color: 'bg-[#f4e5ea] text-[#70243c]', preference: 'Skin fade', note: 'Usually books in the late afternoon.' },
]
export type Status = 'Confirmed' | 'Pending' | 'Arrived' | 'In progress' | 'Completed' | 'Cancelled' | 'No-show'
export type Appointment = {id: number; customer: number; service: number; date: string; time: string; status: Status; tip: number; paid: boolean }
const booking = (id: number, customer: number, service: number, offset: number, time: string, status: Status, tip = 0): Appointment =>
  ({ id, customer, service, date: shiftDay(today, offset), time, status, tip, paid: status === 'Completed' && id !== 2 })
export const initialAppointments = [
  booking(1, 1, 0, 0, '09:00', 'Completed', 150), booking(2, 2, 1, 0, '09:45', 'Completed', 50),
  booking(3, 0, 3, 0, '11:30', 'Confirmed'), booking(4, 3, 0, 0, '14:00', 'Confirmed'),
  booking(5, 4, 2, 0, '15:00', 'Confirmed'), booking(6, 5, 0, 0, '16:30', 'Pending'),
  booking(7, 1, 3, 1, '09:00', 'Confirmed'), booking(8, 2, 1, 1, '10:30', 'Confirmed'),
  booking(9, 3, 2, 3, '14:00', 'Pending'), booking(10, 5, 0, -2, '14:00', 'Cancelled'),
  ...Array.from({ length: 20 }, (_, i) => booking(20 + i, i % 6, i % 4, -1 - Math.floor(i / 3), asTime(540 + (i % 3) * 90), 'Completed', i % 3 === 0 ? 100 : 0)),
]
export const done = (a: Appointment) => a.status === 'Completed'
export const active = (a: Appointment) => !['Completed', 'Cancelled', 'No-show'].includes(a.status)
export const ordered = (a: Appointment, b: Appointment) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)
export const earnings = (a: Appointment) => Math.round(services[a.service].price * .4) + a.tip

export type Notice = { id: number; title: string; detail: string; type: string; date: string; unread: boolean; link?: number; page?: 'My Availability' | 'My Profile' }
export const initialNotices: Notice[] = [
  { id: 1, title: 'New appointment assigned', detail: 'James Kariuki · Haircut & beard trim', type: 'Appointments', date: today, unread: true, link: 3 },
  { id: 2, title: 'Schedule updated', detail: 'Your lunch break is set for 12:30 PM.', type: 'Schedule', date: today, unread: true, page: 'My Availability' },
  { id: 3, title: 'Studio announcement', detail: 'Team briefing on Friday at 9:00 AM.', type: 'Studio', date: shiftDay(today, -1), unread: true },
  { id: 4, title: 'Appointment cancelled', detail: 'Daniel Kiptoo · Classic haircut', type: 'Appointments', date: shiftDay(today, -3), unread: false, link: 10 },
  { id: 5, title: 'Team Portal access enabled', detail: 'Review your contact details and notification preferences.', type: 'Account', date: shiftDay(today, -5), unread: false, page: 'My Profile' },
]
