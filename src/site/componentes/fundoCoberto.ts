import { createContext, useContext } from 'react';

// Avisa o fundo de uma Cortina (Produto) quando a folha já cobriu a tela
// inteira, para ele parar as animações que ninguém está vendo
export const FundoCobertoContexto = createContext(false);
export const useFundoCoberto = () => useContext(FundoCobertoContexto);
