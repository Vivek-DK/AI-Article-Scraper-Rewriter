import { createContext, useContext } from "react";

export const ArticlesContext = createContext(null);
export const useArticles = () => useContext(ArticlesContext);
