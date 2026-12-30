import { useState, type FormEvent } from 'react'
import { forms } from '../data/forms'

type Status = { state: 'idle' | 'sending' | 'done' | 'error'; message: string }
type Result = { ok: boolean; message: string }

export async function sendForm(name: string, data: Record<string, string>): Promise<Result> {
  if (data._gotcha) return { ok: true, message: '' }
  if (forms.provider === 'mailto') {
    const body = Object.entries(data).map(([key, value]) => key + ': ' + value).join('\n')
    window.location.href = 'mailto:' + forms.endpoint + '?subject=' + encodeURIComponent('Message from the website') + '&body=' + encodeURIComponent(body)
    return { ok: true, message: '' }
  }
  if (!forms.endpoint) return { ok: false, message: 'This form is not connected yet.' }
  try {
    const payload = { ...data, form: name, ...(forms.provider === 'web3forms' ? { access_key: forms.key } : {}) }
    const url = forms.provider === 'backend' ? forms.endpoint + '/' + encodeURIComponent(name) : forms.endpoint
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) })
    if (!response.ok) throw new Error(String(response.status))
    return { ok: true, message: forms.success }
  } catch {
    return { ok: false, message: forms.error }
  }
}

export function useForm(name: string) {
  const [status, setStatus] = useState<Status>({ state: 'idle', message: '' })

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>
    setStatus({ state: 'sending', message: 'Sending…' })
    const result = await sendForm(name, data)
    if (result.ok) form.reset()
    setStatus({ state: result.ok ? 'done' : 'error', message: result.message })
  }

  return { onSubmit, status }
}
