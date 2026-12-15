'use client';

import { useEffect, useState, ComponentType } from 'react';

export function AgentationFeedback() {
  const [Component, setComponent] = useState<ComponentType<any> | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      import('agentation')
        .then((mod) => {
          if (mod && mod.Agentation) {
            setComponent(() => mod.Agentation);
          }
        })
        .catch(() => {
          // Gracefully ignore if agentation cannot be loaded
        });
    }
  }, []);

  if (!Component || process.env.NODE_ENV !== 'development') {
    return null;
  }

  return <Component endpoint="http://localhost:4747" />;
}


