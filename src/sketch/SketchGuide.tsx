import styles from './sketch.module.css';

export interface SketchGuideProps {
  hasInput: boolean;
}

export function SketchGuide({ hasInput }: SketchGuideProps) {
  return (
    <g
      className={hasInput ? styles.guideFaded : styles.guide}
      aria-hidden="true"
      pointerEvents="none"
    >
      <circle cx="180" cy="67" r="24" />
      <polygon points="145,105 215,100 225,230 135,230" />
      <polyline points="145,112 104,155 63,128" />
      <polyline points="215,108 256,150 300,117" />
      <polyline points="157,230 130,298 104,376" />
      <polyline points="203,230 232,296 260,374" />
      <circle cx="63" cy="128" r="5" />
      <circle cx="300" cy="117" r="5" />
      <circle cx="104" cy="376" r="6" />
      <circle cx="260" cy="374" r="6" />
    </g>
  );
}
