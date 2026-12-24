import React, { useMemo, useState } from 'react';
import { Backpack } from 'lucide-react';
import { getItemSpriteCandidates } from '../../services/pokeapi/endpoints';

interface ItemSpriteProps {
  name: string;
  spriteUrl?: string | null;
  className: string;
  loading?: 'lazy' | 'eager';
}

export const ItemSprite: React.FC<ItemSpriteProps> = ({ name, spriteUrl, className, loading }) => {
  const candidates = useMemo(
    () => getItemSpriteCandidates(name, spriteUrl),
    [name, spriteUrl]
  );
  const candidatesKey = candidates.join('|');
  const [errorState, setErrorState] = useState<{ key: string; idx: number }>({
    key: candidatesKey,
    idx: 0,
  });

  const activeIdx = errorState.key === candidatesKey ? errorState.idx : 0;
  const src = candidates[activeIdx] ?? null;

  return src ? (
    <img
      key={src}
      src={src}
      alt={name}
      className={className}
      loading={loading}
      onError={() => {
        setErrorState((prev) => ({
          key: candidatesKey,
          idx: (prev.key === candidatesKey ? prev.idx : 0) + 1,
        }));
      }}
    />
  ) : (
    <Backpack role="img" aria-label={`${name}: imagem indisponível`} className={className} />
  );
};
