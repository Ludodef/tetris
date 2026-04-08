import React from 'react';
import { motion } from 'motion/react';
import { PieceType } from '../constants';

interface BlockProps {
  color: string;
  isGhost?: boolean;
  type?: PieceType;
}

export const Block: React.FC<BlockProps> = ({ color, isGhost, type }) => {
  const renderFace = () => {
    if (isGhost) return null;

    switch (type) {
      case 'I': // Sleepy
        return (
          <div className="flex flex-col items-center justify-center">
            <div className="flex gap-2 mb-0.5">
              <div className="w-2 h-0.5 bg-gray-800 rounded-full" />
              <div className="w-2 h-0.5 bg-gray-800 rounded-full" />
            </div>
            <div className="w-1 h-1 bg-gray-800 rounded-full opacity-40" />
            <div className="absolute -top-1 -right-1 text-[8px] font-bold text-blue-400 animate-bounce">zZ</div>
          </div>
        );
      case 'O': // Sparkly/Happy
        return (
          <div className="flex flex-col items-center justify-center">
            <div className="flex gap-1.5 mb-0.5">
              <div className="w-1.5 h-1.5 bg-gray-800 rounded-full relative">
                <div className="absolute top-0 left-0 w-0.5 h-0.5 bg-white rounded-full" />
              </div>
              <div className="w-1.5 h-1.5 bg-gray-800 rounded-full relative">
                <div className="absolute top-0 left-0 w-0.5 h-0.5 bg-white rounded-full" />
              </div>
            </div>
            <div className="w-2 h-1 border-b-2 border-gray-800 rounded-full" />
          </div>
        );
      case 'T': // Shy
        return (
          <div className="flex flex-col items-center justify-center">
            <div className="flex gap-2 mb-0.5">
              <div className="w-1 h-1 bg-gray-800 rounded-full" />
              <div className="w-1 h-1 bg-gray-800 rounded-full" />
            </div>
            <div className="flex gap-3">
              <div className="w-1.5 h-1 bg-pink-400/60 rounded-full blur-[1px]" />
              <div className="w-1.5 h-1 bg-pink-400/60 rounded-full blur-[1px]" />
            </div>
            <div className="absolute top-0 right-0 w-2 h-2 bg-white rounded-sm rotate-45 border border-pink-200" />
          </div>
        );
      case 'L': // Winking
        return (
          <div className="flex flex-col items-center justify-center">
            <div className="flex gap-1.5 mb-0.5 items-center">
              <div className="w-1.5 h-1.5 bg-gray-800 rounded-full" />
              <div className="w-2 h-0.5 bg-gray-800 rounded-full rotate-12" />
            </div>
            <div className="w-1 h-1 border-b border-gray-800 rounded-full" />
            <div className="absolute bottom-1 right-1 text-[10px] text-yellow-500">★</div>
          </div>
        );
      case 'J': // Cool/Sunglasses
        return (
          <div className="flex flex-col items-center justify-center">
            <div className="flex gap-0.5 mb-1">
              <div className="w-3 h-1.5 bg-gray-900 rounded-sm" />
              <div className="w-0.5 h-0.5 bg-gray-900 mt-0.5" />
              <div className="w-3 h-1.5 bg-gray-900 rounded-sm" />
            </div>
            <div className="w-1.5 h-1 border-b border-gray-800 rounded-full" />
          </div>
        );
      case 'S': // Dizzy
        return (
          <div className="flex flex-col items-center justify-center">
            <div className="flex gap-2 mb-0.5">
              <div className="w-2 h-2 border border-gray-800 rounded-full flex items-center justify-center">
                <div className="w-1 h-1 bg-gray-800 rounded-full" />
              </div>
              <div className="w-2 h-2 border border-gray-800 rounded-full flex items-center justify-center">
                <div className="w-1 h-1 bg-gray-800 rounded-full" />
              </div>
            </div>
            <div className="w-2 h-0.5 bg-gray-800 rounded-full" />
          </div>
        );
      case 'Z': // Determined
        return (
          <div className="flex flex-col items-center justify-center">
            <div className="flex gap-2 mb-1">
              <div className="w-2 h-1 bg-gray-800 rounded-full -rotate-12" />
              <div className="w-2 h-1 bg-gray-800 rounded-full rotate-12" />
            </div>
            <div className="w-2 h-0.5 bg-gray-800 rounded-full" />
          </div>
        );
      default:
        return (
          <div className="flex flex-col items-center justify-center">
            <div className="flex gap-1.5 mb-0.5">
              <div className="w-1 h-1 bg-gray-800 rounded-full" />
              <div className="w-1 h-1 bg-gray-800 rounded-full" />
            </div>
            <div className="w-1.5 h-0.5 bg-gray-800 rounded-full opacity-60" />
          </div>
        );
    }
  };

  return (
    <motion.div
      initial={isGhost ? { opacity: 0.3 } : { scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: isGhost ? 0.3 : 1 }}
      className="w-full h-full rounded-md relative flex items-center justify-center overflow-hidden"
      style={{ 
        backgroundColor: color,
        border: `2px solid ${isGhost ? 'transparent' : 'rgba(255,255,255,0.4)'}`,
        boxShadow: isGhost ? 'none' : 'inset -2px -2px 4px rgba(0,0,0,0.1), inset 2px 2px 4px rgba(255,255,255,0.5)'
      }}
    >
      {!isGhost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          {renderFace()}
        </div>
      )}
      {/* Shine effect */}
      {!isGhost && (
        <div className="absolute top-0.5 left-0.5 w-1.5 h-1.5 bg-white opacity-40 rounded-full" />
      )}
    </motion.div>
  );
};
