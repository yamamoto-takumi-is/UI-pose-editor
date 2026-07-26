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
      <circle cx="72" cy="74" r="19" />
      <path d="M72 94 L72 184 M72 112 L35 146 M72 112 L109 146 M72 184 L43 248 M72 184 L101 248" />
      <rect x="132" y="54" width="102" height="190" rx="18" />
      <circle cx="183" cy="87" r="20" />
      <path d="M183 108 L183 166 M183 122 L153 150 M183 122 L213 150 M183 166 L158 218 M183 166 L208 218" />
    </g>
  );
}
