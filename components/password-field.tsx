"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";

type PasswordProps = ComponentProps<"input"> & { id: string; label?: string };

export function PasswordField({ id, label = "Senha", ...props }: PasswordProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="relative">
        <input
          {...props}
          id={id}
          type={visible ? "text" : "password"}
          required
          className="field-input pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-muted-foreground transition hover:text-foreground"
          aria-label={`${visible ? "Ocultar" : "Mostrar"} ${props.name === "confirm_password" ? "confirmação da senha" : "senha"}`}
          aria-controls={id}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </div>
  );
}
