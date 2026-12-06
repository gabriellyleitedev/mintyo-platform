import { createContext, useContext } from 'react';

export const FundoCobertoContexto = createContext(false);
export const useFundoCoberto = () => useContext(FundoCobertoContexto);
