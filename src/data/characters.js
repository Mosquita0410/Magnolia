// A spritesheet tem 10 colunas e 20 linhas. Cada linha é uma personagem.
export const SHEET_COLUMNS = 10;

// Linha da Magnólia na spritesheet (começa em 0, contando de cima)
export const MAGNOLIA_ROW = 3;

// Número do quadro = linha × colunas + coluna
export const frameOf = (row, col) => row * SHEET_COLUMNS + col;