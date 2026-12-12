import { Handle, Position } from '@xyflow/react';

export default function FamilyUnion({ data }) {

  const handles = [
    ['top', Position.Top],
    ['bottom', Position.Bottom],
    ['left', Position.Left],
    ['right', Position.Right]
  ];

  return (
    <div
      title="Union parental"
      style={{
        width: 10,
        height: 10,
        borderRadius: '50%',
        background: data?.color || '#a58d58',
        border: '1px solid #77634a'
      }}
    >
      {handles.map(([id, position]) => (
        <div key={id}>
          <Handle
            id={id + '-in'}
            type="target"
            position={position}
            style={{ opacity: 0 }}
          />
          <Handle
            id={id + '-out'}
            type="source"
            position={position}
            style={{ opacity: 0 }}
          />
        </div>
      ))}
    </div>
  );
}
