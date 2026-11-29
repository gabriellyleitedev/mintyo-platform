import { createContext, useContext } from 'react';

// Avisa o fundo de uma Cortina
export const FundoCobertoContexto = createContext(false);
export const useFundoCoberto = () => useContext(FundoCobertoContexto);
