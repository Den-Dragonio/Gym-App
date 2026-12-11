import { TrainingCustomizer } from '../components/TrainingCustomizer';

export const Customize = () => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
        maxWidth: '1040px',
        margin: '0 auto',
        width: '100%',
      }}
    >
      <TrainingCustomizer />
    </div>
  );
};
