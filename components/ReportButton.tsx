'use client';

import { useState } from 'react';
import { sendReport } from '@/lib/remote';
import { whatsappLink } from '@/lib/contact';

export default function ReportButton({ target }: { target: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  if (msg) return <p className="mt-2 text-sm text-neon">{msg}</p>;
  if (!open) return <button className="btn-ghost mt-2 min-h-9 text-sm" onClick={() => setOpen(true)}>Reportar erro</button>;
  return (
    <form
      className="mt-2 space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (text.trim().length < 5) return;
        const r = await sendReport(target, text.trim());
        setMsg(r.remote ? 'Obrigado! Enviado para a moderação.' : 'Obrigado! Registrado neste aparelho (a moderação online ainda não foi configurada).');
      }}
    >
      <textarea className="input min-h-20 w-full" value={text} onChange={(e) => setText(e.target.value)} placeholder="O que está errado? (foto, clube, posição…)" aria-label="Descreva o erro" />
      <div className="flex gap-2">
        <button className="btn-neon min-h-9 text-sm" disabled={text.trim().length < 5}>Enviar</button>
        <button type="button" className="btn-ghost min-h-9 text-sm" onClick={() => setOpen(false)}>Cancelar</button>
        <a className="btn-ghost min-h-9 text-sm" href={whatsappLink(`Erro no TANA FUT (${target}): ${text.trim()}`)} target="_blank" rel="noopener noreferrer">
          Mandar no WhatsApp
        </a>
      </div>
    </form>
  );
}
