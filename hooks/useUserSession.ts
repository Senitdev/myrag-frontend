// hooks/useUserSession.ts
import { useState, useEffect } from 'react';

export function useUserSession() {
  const [userIds, setUserId] = useState<string>('');

  useEffect(() => {
    let storedUserId = localStorage.getItem('rag_user_id');

    // Vérifie si l'ID est absent ou s'il contient encore le préfixe "user_"
    if (!storedUserId || storedUserId.startsWith('user_')) {
      // Génère un UUID RFC 4122 strict sans préfixe
      storedUserId = crypto.randomUUID(); 
      localStorage.setItem('rag_user_id', storedUserId);
    }

    setUserId(storedUserId);
  }, []);

  return { userIds };
}