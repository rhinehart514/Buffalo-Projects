import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface TypeWriterProps {
  text: string;
  className?: string;
  speed?: number;
  delay?: number;
  cursor?: boolean;
  cursorChar?: string;
  onComplete?: () => void;
}

export const TypeWriter: React.FC<TypeWriterProps> = ({
  text,
  className = '',
  speed = 50,
  delay = 0,
  cursor = true,
  cursorChar = '|',
  onComplete,
}) => {
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showCursor, setShowCursor] = useState(cursor);
  
  useEffect(() => {
    let timeout: NodeJS.Timeout;
    
    const startTyping = () => {
      setIsTyping(true);
      let currentIndex = 0;
      
      const typeNextChar = () => {
        if (currentIndex < text.length) {
          setDisplayedText(text.slice(0, currentIndex + 1));
          currentIndex++;
          timeout = setTimeout(typeNextChar, speed);
        } else {
          setIsTyping(false);
          if (onComplete) onComplete();
        }
      };
      
      timeout = setTimeout(typeNextChar, delay);
    };
    
    startTyping();
    
    return () => clearTimeout(timeout);
  }, [text, speed, delay, onComplete]);
  
  return (
    <span className={className}>
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        {displayedText}
      </motion.span>
      {cursor && (
        <AnimatePresence>
          {(isTyping || showCursor) && (
            <motion.span
              className="inline-block"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0] }}
              transition={{
                duration: 1,
                repeat: Infinity,
                ease: "linear",
              }}
            >
              {cursorChar}
            </motion.span>
          )}
        </AnimatePresence>
      )}
    </span>
  );
};

// Multi-line typewriter for arrays of text
interface MultiTypeWriterProps {
  lines: string[];
  className?: string;
  lineClassName?: string;
  speed?: number;
  delay?: number;
  lineDelay?: number;
  onComplete?: () => void;
}

export const MultiTypeWriter: React.FC<MultiTypeWriterProps> = ({
  lines,
  className = '',
  lineClassName = '',
  speed = 50,
  delay = 0,
  lineDelay = 500,
  onComplete,
}) => {
  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [completedLines, setCompletedLines] = useState<string[]>([]);
  
  const handleLineComplete = () => {
    if (currentLineIndex < lines.length - 1) {
      setCompletedLines([...completedLines, lines[currentLineIndex]]);
      setTimeout(() => {
        setCurrentLineIndex(currentLineIndex + 1);
      }, lineDelay);
    } else {
      setCompletedLines([...completedLines, lines[currentLineIndex]]);
      if (onComplete) onComplete();
    }
  };
  
  return (
    <div className={className}>
      {completedLines.map((line, index) => (
        <div key={index} className={lineClassName}>
          {line}
        </div>
      ))}
      {currentLineIndex < lines.length && (
        <div className={lineClassName}>
          <TypeWriter
            text={lines[currentLineIndex]}
            speed={speed}
            delay={currentLineIndex === 0 ? delay : 0}
            cursor={currentLineIndex === lines.length - 1}
            onComplete={handleLineComplete}
          />
        </div>
      )}
    </div>
  );
};