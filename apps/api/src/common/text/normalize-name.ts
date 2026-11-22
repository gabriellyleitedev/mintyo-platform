// Forma usada para comparar nomes: "  Aluguél " e "aluguel" são a mesma categoria.
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// Nome para exibir: sem espaços sobrando, mas com acento e maiúsculas como a pessoa digitou.
export const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim();
