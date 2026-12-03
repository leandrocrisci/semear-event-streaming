import type { ReactElement } from 'react';
import { Badge } from '@fluentui/react-components';
import {
  ArrowSync24Regular,
  CheckmarkCircle24Regular,
  Cloud24Regular,
  Database24Regular,
} from '@fluentui/react-icons';
import type { StatusKafka } from '../types';

const MAPA: Record<StatusKafka, {
  icon: ReactElement;
  texto: string;
  cor: 'warning' | 'success' | 'danger' | 'informative';
}> = {
  SOMENTE_KAFKA: {
    icon: <Cloud24Regular />,
    texto: 'Só no Kafka',
    cor: 'warning',
  },
  SINCRONIZADO: {
    icon: <CheckmarkCircle24Regular />,
    texto: 'Kafka + PostgreSQL',
    cor: 'success',
  },
  DESATUALIZADO: {
    icon: <ArrowSync24Regular />,
    texto: 'PostgreSQL desatualizado',
    cor: 'danger',
  },
  SOMENTE_POSTGRES: {
    icon: <Database24Regular />,
    texto: 'Só no PostgreSQL',
    cor: 'informative',
  },
};

export function StatusSync({ status }: { status: StatusKafka }) {
  const item = MAPA[status];
  return (
    <Badge
      appearance="filled"
      color={item.cor}
      size="large"
      icon={item.icon}
      aria-label={`Localização: ${item.texto}`}
    >
      {item.texto}
    </Badge>
  );
}
