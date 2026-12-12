// Função helper para formatar valores monetários no padrão brasileiro
export const formatCurrency = (value: number): string => {
  return value.toLocaleString('pt-BR', { 
    minimumFractionDigits: 2, 
    maximumFractionDigits: 2 
  });
};

// Função helper para formatar números inteiros com separador de milhares
export const formatNumber = (value: number): string => {
  return value.toLocaleString('pt-BR');
};
