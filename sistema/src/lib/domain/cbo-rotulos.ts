const ROTULOS_CBO: Record<string, string> = {
  "225125": "Médico Clínico",
  "225142": "Médico ESF",
  "225124": "Médico Pediatra",
  "225225": "Médico Cirurgião Geral",
  "225250": "Médico Ginecologista e Obstetra",
  "225270": "Médico Ortopedista",
  "225285": "Médico Urologista",
  "225133": "Médico Psiquiatra",
  "225135": "Médico Dermatologista",
  "225151": "Médico Anestesiologista",
  "225155": "Médico Endocrinologista",
  "223505": "Enfermeiro",
  "223565": "Enfermeiro ESF",
  "223208": "Cirurgião-Dentista",
  "223293": "Cirurgião-Dentista ESF",
  "223605": "Fisioterapeuta",
  "223710": "Nutricionista",
  "251510": "Psicólogo",
  "251605": "Assistente Social",
  "322205": "Técnico de Enfermagem",
  "322245": "Técnico de Enfermagem ESF",
};

/** Retorna rótulo legível para o CBO (ex.: "Médico Clínico (225125)") ou string vazia se ausente. */
export function rotuloCbo(cbo: string | null | undefined): string {
  const cod = cbo?.trim();
  if (!cod) return "";
  const nome = ROTULOS_CBO[cod];
  return nome ? `${nome} (${cod})` : `CBO ${cod}`;
}
