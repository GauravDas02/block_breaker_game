"use client"

import type React from "react"

import { useEffect, useRef, useState, useCallback } from "react"

const CANVAS_WIDTH = 800
const CANVAS_HEIGHT = 600
const BRICK_ROWS = 5
const BRICK_COLUMNS = 9
const BRICK_WIDTH = 75
const BRICK_HEIGHT = 25
const BRICK_PADDING = 8
const BRICK_OFFSET_TOP = 80
const BRICK_OFFSET_LEFT = (CANVAS_WIDTH - (BRICK_COLUMNS * BRICK_WIDTH + (BRICK_COLUMNS - 1) * BRICK_PADDING)) / 2


const POWER_UP_TYPES = [
  { type: "expand", color: "#00FF00", duration: 10000, name: "Paddle Expand", icon: "#00FF00" },
  { type: "shrink", color: "#FF0000", duration: 7000, name: "Paddle Shrink", icon: "#FF0000" },
  { type: "slowBall", color: "#0000FF", duration: 8000, name: "Slow Ball", icon: "#0000FF" },
  { type: "fastBall", color: "#FFFF00", duration: 6000, name: "Fast Ball", icon: "#FFFF00" },
  { type: "extraLife", color: "#FF00FF", duration: 0, name: "Extra Life", icon: "#FF00FF" },
]

interface Brick {
  x: number
  y: number
  width: number
  height: number
  strength: number
  visible: boolean
  hasPowerUp: boolean
  powerUpType: any
  particles: Particle[]
  hueShift: number
  glowSize: number
}

interface Particle {
  x: number
  y: number
  size: number
  dx: number
  dy: number
  opacity: number
  color: string
  rotation: number
  rotationSpeed: number
}

interface PowerUp {
  x: number
  y: number
  width: number
  height: number
  dy: number
  type: string
  color: string
  duration: number
  name: string
  icon: string
  rotation: number
  pulse: number
  collected: boolean
}

interface Ball {
  x: number
  y: number
  radius: number
  dx: number
  dy: number
  speedMultiplier: number
  trail: Array<{ x: number; y: number; radius: number }>
  maxTrailLength: number
}

interface Paddle {
  x: number
  y: number
  width: number
  height: number
  hasPowerUp: boolean
  powerUpType: string | null
  powerUpTimer: number
}

export default function NeonBreakoutGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationRef = useRef<number | undefined>(undefined)
  const pauseTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    const link = document.createElement('link')
    link.href = 'https://fonts.googleapis.com/css2?family=Solway:wght@300;400;500;700;800&display=swap'
    link.rel = 'stylesheet'
    document.head.appendChild(link)

    return () => {
      document.head.removeChild(link)
    }
  }, [])

  const [score, setScore] = useState(0)
  const [level, setLevel] = useState(1)
  const [lives, setLives] = useState(3)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isAutoPaused, setIsAutoPaused] = useState(false)
  const [gameStarted, setGameStarted] = useState(false)
  const [isDarkMode, setIsDarkMode] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isSoundOn, setIsSoundOn] = useState(true)
  const [highScore, setHighScore] = useState(0)
  const [showMessage, setShowMessage] = useState(false)
  const [messageText, setMessageText] = useState("")
  const [showPowerUpIndicator, setShowPowerUpIndicator] = useState(false)
  const [powerUpText, setPowerUpText] = useState("")
  const [powerUpTimer, setPowerUpTimer] = useState(0)
  const [showLevelTransition, setShowLevelTransition] = useState(false)
  const [showControls, setShowControls] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [loadingFadeOut, setLoadingFadeOut] = useState(false)
  const [showHelpModal, setShowHelpModal] = useState(false)

  const audioContextRef = useRef<AudioContext | null>(null)

  const [bricks, setBricks] = useState<Brick[][]>([])
  const [activePowerUps, setActivePowerUps] = useState<PowerUp[]>([])

  const ballRef = useRef<Ball>({
    x: CANVAS_WIDTH / 2,
    y: CANVAS_HEIGHT - 50,
    radius: 10,
    dx: 5,
    dy: -5,
    speedMultiplier: 1,
    trail: [],
    maxTrailLength: 5,
  })

  const paddleRef = useRef<Paddle>({
    x: CANVAS_WIDTH / 2 - 50,
    y: CANVAS_HEIGHT - 30,
    width: 100,
    height: 15,
    hasPowerUp: false,
    powerUpType: null,
    powerUpTimer: 0,
  })

  useEffect(() => {
    if (typeof window !== 'undefined') {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
    }
  }, [])

  useEffect(() => {
    const savedHighScore = localStorage.getItem("neonBreakoutHighScore")
    if (savedHighScore) {
      setHighScore(Number.parseInt(savedHighScore))
    }
  }, [])

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.removeAttribute("data-theme")
    } else {
      document.documentElement.setAttribute("data-theme", "light")
    }
  }, [isDarkMode])

  const createBricks = useCallback(() => {
    const newBricks: Brick[][] = []

    for (let c = 0; c < BRICK_COLUMNS; c++) {
      newBricks[c] = []
      for (let r = 0; r < BRICK_ROWS; r++) {
        let strength = Math.min(3, Math.ceil(level / 2))
        if (level > 3 && Math.random() < 0.2) {
          strength += 1
        }

        const hasPowerUp = Math.random() < 0.2 
        const powerUpType = hasPowerUp ? POWER_UP_TYPES[Math.floor(Math.random() * POWER_UP_TYPES.length)] : null

        const brickX = c * (BRICK_WIDTH + BRICK_PADDING) + BRICK_OFFSET_LEFT
        const brickY = r * (BRICK_HEIGHT + BRICK_PADDING) + BRICK_OFFSET_TOP
        const hueShift = Math.floor(Math.random() * 20) - 10

        newBricks[c][r] = {
          x: brickX,
          y: brickY,
          width: BRICK_WIDTH,
          height: BRICK_HEIGHT,
          strength,
          visible: true,
          hasPowerUp,
          powerUpType,
          particles: [],
          hueShift,
          glowSize: Math.random() * 5 + 5,
        }
      }
    }

    setBricks(newBricks)
  }, [level])

  const getBrickColor = (strength: number, hueShift = 0) => {
    let h: number, s: number, l: number

    switch (strength) {
      case 1:
      h = (0 + hueShift) % 360      // Red
      s = 90
      l = 60
      break
    case 2:
      h = (280 + hueShift) % 360    // Purple
      s = 70
      l = 58
      break
    case 3:
      h = (220 + hueShift) % 360    // Blue
      s = 65
      l = 60
      break
    case 4:
      h = (140 + hueShift) % 360    // Green
      s = 60
      l = 50
      break
    default:
      h = (50 + hueShift) % 360     // Yellow
      s = 70
      l = 55
    }

    const rgbColor = hslToRgb(h / 360, s / 100, l / 100)
    return rgbToHex(rgbColor.r, rgbColor.g, rgbColor.b)
  }

  const hslToRgb = (h: number, s: number, l: number) => {
    let r: number, g: number, b: number

    if (s === 0) {
      r = g = b = l
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1
        if (t > 1) t -= 1
        if (t < 1/6) return p + (q - p) * 6 * t
        if (t < 1/2) return q
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6
        return p
      }

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s
      const p = 2 * l - q

      r = hue2rgb(p, q, h + 1/3)
      g = hue2rgb(p, q, h)
      b = hue2rgb(p, q, h - 1/3)
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    }
  }

  const rgbToHex = (r: number, g: number, b: number) => {
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
  }

  const hexToRgba = (hex: string, alpha: number) => {
    return `rgba(${hexToRgb(hex)}, ${alpha})`
  }

  const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    return result ? 
      `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : 
      '255, 255, 255'
  }

  const playSound = (frequency: number, duration: number, type: OscillatorType = 'sine', volume: number = 0.1) => {
    if (!isSoundOn || !audioContextRef.current) return

    try {
      const oscillator = audioContextRef.current.createOscillator()
      const gainNode = audioContextRef.current.createGain()
      
      oscillator.connect(gainNode)
      gainNode.connect(audioContextRef.current.destination)
      
      oscillator.frequency.setValueAtTime(frequency, audioContextRef.current.currentTime)
      oscillator.type = type
      
      gainNode.gain.setValueAtTime(volume, audioContextRef.current.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContextRef.current.currentTime + duration)
      
      oscillator.start(audioContextRef.current.currentTime)
      oscillator.stop(audioContextRef.current.currentTime + duration)
    } catch (error) {
      console.log('Audio not supported')
    }
  }

  const playBrickBreakSound = (strength: number) => {
    if (!isSoundOn) return
    
    const frequencies = [800, 600, 400, 300, 200] 
    const frequency = frequencies[strength - 1] || 400

    playSound(frequency, 0.1, 'square', 0.15)
    setTimeout(() => playSound(frequency * 0.7, 0.08, 'sine', 0.1), 30)
  }

  const playPaddleHitSound = () => {
    if (!isSoundOn) return
    playSound(220, 0.1, 'sine', 0.1)
  }

  const playPowerUpSound = () => {
    if (!isSoundOn) return

    playSound(523, 0.1, 'sine', 0.12)
    setTimeout(() => playSound(659, 0.1, 'sine', 0.12), 50)
    setTimeout(() => playSound(784, 0.1, 'sine', 0.12), 100) 
  }

  const playGameOverSound = () => {
    if (!isSoundOn) return

    playSound(440, 0.2, 'sine', 0.15) 
    setTimeout(() => playSound(392, 0.2, 'sine', 0.15), 150) 
    setTimeout(() => playSound(349, 0.4, 'sine', 0.15), 300) 
  }

  const playLevelCompleteSound = () => {
    if (!isSoundOn) return

    const notes = [523, 659, 784, 1047] 
    notes.forEach((note, index) => {
      setTimeout(() => playSound(note, 0.15, 'sine', 0.12), index * 100)
    })
  }

  const lightenColor = (hex: string, percent: number) => {
    let r = parseInt(hex.substring(1, 3), 16)
    let g = parseInt(hex.substring(3, 5), 16)
    let b = parseInt(hex.substring(5, 7), 16)

    r = Math.min(255, Math.floor(r * (100 + percent) / 100))
    g = Math.min(255, Math.floor(g * (100 + percent) / 100))
    b = Math.min(255, Math.floor(b * (100 + percent) / 100))

    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
  }

  const darkenColor = (hex: string, percent: number) => {
    let r = parseInt(hex.substring(1, 3), 16)
    let g = parseInt(hex.substring(3, 5), 16)
    let b = parseInt(hex.substring(5, 7), 16)

    r = Math.max(0, Math.floor(r * (100 - percent) / 100))
    g = Math.max(0, Math.floor(g * (100 - percent) / 100))
    b = Math.max(0, Math.floor(b * (100 - percent) / 100))

    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
  }

  const createBrickParticles = (brick: Brick) => {
    const particleCount = 20

    for (let i = 0; i < particleCount; i++) {
      const size = Math.random() * 6 + 2
      const speedX = (Math.random() - 0.5) * 7
      const speedY = (Math.random() - 0.5) * 7

      brick.particles.push({
        x: brick.x + brick.width / 2,
        y: brick.y + brick.height / 2,
        size: size,
        dx: speedX,
        dy: speedY,
        opacity: 1,
        color: getBrickColor(brick.strength + 1, brick.hueShift),
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10
      })
    }
  }

  const updateParticles = (ctx: CanvasRenderingContext2D) => {
    bricks.forEach(column => {
      column.forEach(brick => {
        if (brick.particles.length > 0) {
          for (let i = 0; i < brick.particles.length; i++) {
            const particle = brick.particles[i]

            particle.x += particle.dx
            particle.y += particle.dy

            particle.dy += 0.05

            particle.rotation += particle.rotationSpeed

            particle.opacity -= 0.02
            particle.size -= 0.1

            if (particle.opacity <= 0 || particle.size <= 0) {
              brick.particles.splice(i, 1)
              i--
              continue
            }

            ctx.save()
            ctx.translate(particle.x, particle.y)
            ctx.rotate(particle.rotation * Math.PI / 180)

            ctx.shadowBlur = 15
            ctx.shadowColor = particle.color

            if (Math.random() > 0.5) {
              ctx.fillStyle = `rgba(${hexToRgb(particle.color)}, ${particle.opacity})`
              ctx.fillRect(-particle.size/2, -particle.size/2, particle.size, particle.size)
            } else {
              ctx.beginPath()
              ctx.arc(0, 0, particle.size/2, 0, Math.PI * 2)
              ctx.fillStyle = `rgba(${hexToRgb(particle.color)}, ${particle.opacity})`
              ctx.fill()
              ctx.closePath()
            }

            ctx.restore()
          }
        }
      })
    })
  }

  const isLevelComplete = () => {
    return bricks.every((column) => column.every((brick) => !brick.visible))
  }

  const applyPowerUp = (powerUp: PowerUp) => {
    const paddle = paddleRef.current
    const ball = ballRef.current

    resetPowerUps()

         setShowPowerUpIndicator(true)
     setPowerUpText(`${powerUp.name} Activated!`)

    switch (powerUp.type) {
      case "expand":
        paddle.width = 150
        paddle.hasPowerUp = true
        paddle.powerUpType = "expand"
        paddle.powerUpTimer = powerUp.duration
        setPowerUpTimer(Math.ceil(powerUp.duration / 1000))
        break
      case "shrink":
        paddle.width = 70
        paddle.hasPowerUp = true
        paddle.powerUpType = "shrink"
        paddle.powerUpTimer = powerUp.duration
        setPowerUpTimer(Math.ceil(powerUp.duration / 1000))
        break
      case "slowBall":
        ball.speedMultiplier = 0.7
        ball.dx *= ball.speedMultiplier
        ball.dy *= ball.speedMultiplier
        paddle.hasPowerUp = true
        paddle.powerUpType = "slowBall"
        paddle.powerUpTimer = powerUp.duration
        setPowerUpTimer(Math.ceil(powerUp.duration / 1000))
        break
      case "fastBall":
        ball.speedMultiplier = 1.5
        ball.dx *= ball.speedMultiplier
        ball.dy *= ball.speedMultiplier
        paddle.hasPowerUp = true
        paddle.powerUpType = "fastBall"
        paddle.powerUpTimer = powerUp.duration
        setPowerUpTimer(Math.ceil(powerUp.duration / 1000))
        break
      case "extraLife":
        setLives((prev) => prev + 1)
        displayMessage("+1 Life!", 1000)
        setShowPowerUpIndicator(false)
        break
    }
  }

  const resetPowerUps = () => {
    const paddle = paddleRef.current
    const ball = ballRef.current

    if (paddle.hasPowerUp) {
      if (paddle.powerUpType === "slowBall" || paddle.powerUpType === "fastBall") {
        ball.dx /= ball.speedMultiplier
        ball.dy /= ball.speedMultiplier
        ball.speedMultiplier = 1
      }

      paddle.width = 100
      paddle.hasPowerUp = false
      paddle.powerUpType = null
      paddle.powerUpTimer = 0
      setShowPowerUpIndicator(false)
    }
  }

  const displayMessage = (text: string, duration = 0) => {
    setMessageText(text)
    setShowMessage(true)

    if (duration > 0) {
      setTimeout(() => {
        setShowMessage(false)
      }, duration)
    }
  }

  const checkCollisions = () => {
    const ball = ballRef.current

    for (let c = 0; c < BRICK_COLUMNS; c++) {
      for (let r = 0; r < BRICK_ROWS; r++) {
        const brick = bricks[c]?.[r]

        if (brick?.visible) {
          if (
            ball.x + ball.radius > brick.x &&
            ball.x - ball.radius < brick.x + brick.width &&
            ball.y + ball.radius > brick.y &&
            ball.y - ball.radius < brick.y + brick.height
          ) {
            const ballCenterX = ball.x
            const ballCenterY = ball.y
            const brickCenterX = brick.x + brick.width / 2
            const brickCenterY = brick.y + brick.height / 2

            const deltaX = ballCenterX - brickCenterX
            const deltaY = ballCenterY - brickCenterY

            const overlapX = brick.width / 2 + ball.radius - Math.abs(deltaX)
            const overlapY = brick.height / 2 + ball.radius - Math.abs(deltaY)

            if (overlapX < overlapY) {
              ball.dx = -ball.dx
              if (deltaX > 0) {
                ball.x = brick.x + brick.width + ball.radius + 1
              } else {
                ball.x = brick.x - ball.radius - 1
              }
            } else {
              ball.dy = -ball.dy
              if (deltaY > 0) {
                ball.y = brick.y + brick.height + ball.radius + 1
              } else {
                ball.y = brick.y - ball.radius - 1
              }
            }

            ball.dx += (Math.random() - 0.5) * 0.3
            ball.dy += (Math.random() - 0.5) * 0.3
          
            playBrickBreakSound(brick.strength)

            brick.strength--

            if (brick.strength <= 0) {
              brick.visible = false

              createBrickParticles(brick)

              if (brick.hasPowerUp && brick.powerUpType) {
                setActivePowerUps((prev) => [
                  ...prev,
                  {
                    x: brick.x + brick.width / 2 - 10, 
                    y: brick.y + brick.height + 5, 
                    width: 20,
                    height: 20,
                    dy: 3, 
                    type: brick.powerUpType.type,
                    color: brick.powerUpType.color,
                    duration: brick.powerUpType.duration,
                    name: brick.powerUpType.name,
                    icon: brick.powerUpType.icon,
                    rotation: 0,
                    pulse: 0,
                    collected: false,
                  },
                ])
              }

              const newScore = score + 10 * level
              setScore(newScore)

              if (newScore > highScore) {
                setHighScore(newScore)
                localStorage.setItem("neonBreakoutHighScore", newScore.toString())
              }
            }

            if (isLevelComplete()) {
              playLevelCompleteSound()
              nextLevel()
            }

            return
          }
        }
      }
    }
  }

  const nextLevel = () => {
    setLevel((prev) => prev + 1)
    setShowLevelTransition(true)

    const ball = ballRef.current
    const paddle = paddleRef.current

    ball.x = CANVAS_WIDTH / 2
    ball.y = CANVAS_HEIGHT - 50

    const baseSpeed = 5 + level * 0.5
    ball.dx = baseSpeed * (ball.dx > 0 ? 1 : -1)
    ball.dy = -baseSpeed

    paddle.width = 100
    paddle.x = CANVAS_WIDTH / 2 - paddle.width / 2
    paddle.hasPowerUp = false
    paddle.powerUpType = null

    setShowPowerUpIndicator(false)
    setActivePowerUps([])
    setIsPlaying(false)

    setTimeout(() => {
      setShowLevelTransition(false)
      setIsPlaying(true)
      createBricks()
    }, 2000)
  }

  const gameLoop = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const ball = ballRef.current
    const paddle = paddleRef.current

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    ctx.fillStyle = isDarkMode ? "#0a0a1a" : "#f9f9f9"; 
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const getTopMostBrickY = () => {
      for (let r = 0; r < BRICK_ROWS; r++) {
        for (let c = 0; c < BRICK_COLUMNS; c++) {
          const brick = bricks[c]?.[r]
          if (brick?.visible) {
            return brick.y
          }
        }
      }
      return BRICK_OFFSET_TOP 
    }


    if (isPlaying && !isPaused) {
      ball.trail.push({ x: ball.x, y: ball.y, radius: ball.radius })
      if (ball.trail.length > ball.maxTrailLength) {
        ball.trail.shift()
      }

      ball.trail.forEach((trail, i) => {
        const alpha = (i / ball.trail.length) * 0.5
        ctx.beginPath()
        ctx.arc(trail.x, trail.y, trail.radius * (i / ball.trail.length), 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
        ctx.fill()
      })
    }

    ctx.save()
    const paddleGlowSize = 10
    const paddleGlowColor = paddle.hasPowerUp
      ? paddle.powerUpType === "expand"
        ? "rgba(0, 255, 0, 0.5)"
        : paddle.powerUpType === "shrink"
          ? "rgba(255, 0, 0, 0.5)"
          : paddle.powerUpType === "slowBall"
            ? "rgba(0, 0, 255, 0.5)"
            : paddle.powerUpType === "fastBall"
              ? "rgba(255, 255, 0, 0.5)"
              : "rgba(0, 255, 225, 0.5)"
      : "rgba(0, 255, 225, 0.5)"

    ctx.shadowBlur = paddleGlowSize
    ctx.shadowColor = paddleGlowColor

    const paddleRadius = 8
    ctx.beginPath()
    ctx.moveTo(paddle.x + paddleRadius, paddle.y)
    ctx.lineTo(paddle.x + paddle.width - paddleRadius, paddle.y)
    ctx.arcTo(paddle.x + paddle.width, paddle.y, paddle.x + paddle.width, paddle.y + paddleRadius, paddleRadius)
    ctx.lineTo(paddle.x + paddle.width, paddle.y + paddle.height - paddleRadius)
    ctx.arcTo(paddle.x + paddle.width, paddle.y + paddle.height, paddle.x + paddle.width - paddleRadius, paddle.y + paddle.height, paddleRadius)
    ctx.lineTo(paddle.x + paddleRadius, paddle.y + paddle.height)
    ctx.arcTo(paddle.x, paddle.y + paddle.height, paddle.x, paddle.y + paddle.height - paddleRadius, paddleRadius)
    ctx.lineTo(paddle.x, paddle.y + paddleRadius)
    ctx.arcTo(paddle.x, paddle.y, paddle.x + paddleRadius, paddle.y, paddleRadius)

    let paddleGradient: CanvasGradient
    if (paddle.hasPowerUp) {
      switch(paddle.powerUpType) {
        case 'expand': 
          paddleGradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.width, paddle.y)
          paddleGradient.addColorStop(0, '#00FF00')
          paddleGradient.addColorStop(1, '#00CC00')
          break
        case 'shrink': 
          paddleGradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.width, paddle.y)
          paddleGradient.addColorStop(0, '#FF0000')
          paddleGradient.addColorStop(1, '#CC0000')
          break
        case 'slowBall': 
          paddleGradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.width, paddle.y)
          paddleGradient.addColorStop(0, '#0000FF')
          paddleGradient.addColorStop(1, '#0000CC')
          break
        case 'fastBall': 
          paddleGradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.width, paddle.y)
          paddleGradient.addColorStop(0, '#FFFF00')
          paddleGradient.addColorStop(1, '#CCCC00')
          break
        default: 
          paddleGradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.width, paddle.y)
          paddleGradient.addColorStop(0, '#00ffe1')
          paddleGradient.addColorStop(1, '#01ccb6')
      }
    } else {
      paddleGradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x + paddle.width, paddle.y)
      paddleGradient.addColorStop(0, '#00ffe1')
      paddleGradient.addColorStop(1, '#01ccb6')
    }

    ctx.fillStyle = paddleGradient
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(paddle.x + paddleRadius, paddle.y + 2)
    ctx.lineTo(paddle.x + paddle.width - paddleRadius, paddle.y + 2)
    ctx.arcTo(paddle.x + paddle.width - 2, paddle.y + 2, paddle.x + paddle.width - 2, paddle.y + paddleRadius, paddleRadius - 2)
    ctx.lineTo(paddle.x + paddle.width - 2, paddle.y + paddle.height/2)
    ctx.lineTo(paddle.x + 2, paddle.y + paddle.height/2)
    ctx.lineTo(paddle.x + 2, paddle.y + paddleRadius)
    ctx.arcTo(paddle.x + 2, paddle.y + 2, paddle.x + paddleRadius, paddle.y + 2, paddleRadius - 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
    ctx.fill()
    ctx.closePath()

    ctx.restore()

    ctx.save()
    ctx.shadowBlur = 15
    ctx.shadowColor = "rgba(255, 255, 255, 0.3)"
    ctx.beginPath()
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2)

    const ballGradient = ctx.createRadialGradient(
      ball.x - ball.radius / 3,
      ball.y - ball.radius / 3,
      ball.radius / 4,
      ball.x,
      ball.y,
      ball.radius,
    )

    if (isDarkMode) {
      ballGradient.addColorStop(0, "#ffffff")
      ballGradient.addColorStop(1, "#cccccc")
    } else {
      ballGradient.addColorStop(0, "#bbbbbb")
      ballGradient.addColorStop(1, "#888888")
    }

    ballGradient.addColorStop(0, "#ffffff")
    ballGradient.addColorStop(1, "#cccccc")

    ctx.fillStyle = ballGradient
    ctx.fill()
    ctx.restore()

    bricks.forEach((column, c) => {
      column.forEach((brick, r) => {
        if (brick.visible) {
          ctx.save()

          const baseColor = getBrickColor(brick.strength, brick.hueShift)
          const glowIntensity = brick.glowSize + Math.sin(Date.now() / 800 + c * r) * 1
          
          ctx.shadowBlur = glowIntensity
          ctx.shadowColor = baseColor
          
          const brickRadius = 6
          ctx.beginPath()
          ctx.moveTo(brick.x + brickRadius, brick.y)
          ctx.lineTo(brick.x + brick.width - brickRadius, brick.y)
          ctx.arcTo(brick.x + brick.width, brick.y, brick.x + brick.width, brick.y + brickRadius, brickRadius)
          ctx.lineTo(brick.x + brick.width, brick.y + brick.height - brickRadius)
          ctx.arcTo(brick.x + brick.width, brick.y + brick.height, brick.x + brick.width - brickRadius, brick.y + brick.height, brickRadius)
          ctx.lineTo(brick.x + brickRadius, brick.y + brick.height)
          ctx.arcTo(brick.x, brick.y + brick.height, brick.x, brick.y + brick.height - brickRadius, brickRadius)
          ctx.lineTo(brick.x, brick.y + brickRadius)
          ctx.arcTo(brick.x, brick.y, brick.x + brickRadius, brick.y, brickRadius)

          const brickGradient = ctx.createLinearGradient(brick.x, brick.y, brick.x, brick.y + brick.height)
          const brighterColor = lightenColor(baseColor, 40)
          const darkerColor = darkenColor(baseColor, 15)

          brickGradient.addColorStop(0, brighterColor)
          brickGradient.addColorStop(0.3, baseColor)
          brickGradient.addColorStop(1, darkerColor)

          ctx.fillStyle = brickGradient
          ctx.fill()

          ctx.shadowBlur = 0

          ctx.beginPath()
          ctx.moveTo(brick.x + 6, brick.y + 3)
          ctx.lineTo(brick.x + brick.width - 6, brick.y + 3)
          ctx.arcTo(brick.x + brick.width - 3, brick.y + 3, brick.x + brick.width - 3, brick.y + 6, 3)
          ctx.lineTo(brick.x + brick.width - 3, brick.y + brick.height * 0.4)
          ctx.lineTo(brick.x + 3, brick.y + brick.height * 0.4)
          ctx.lineTo(brick.x + 3, brick.y + 6)
          ctx.arcTo(brick.x + 3, brick.y + 3, brick.x + 6, brick.y + 3, 3)
          ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
          ctx.fill()

          const innerGradient = ctx.createLinearGradient(brick.x, brick.y, brick.x, brick.y + brick.height)
          innerGradient.addColorStop(0, `rgba(255, 255, 255, 0.4)`)
          innerGradient.addColorStop(0.5, `rgba(255, 255, 255, 0.1)`)
          innerGradient.addColorStop(1, `rgba(255, 255, 255, 0)`)
          
          ctx.fillStyle = innerGradient
          ctx.fillRect(brick.x + 5, brick.y + 2, brick.width - 10, brick.height * 0.6)

          if (brick.hasPowerUp && brick.powerUpType) {
            // ctx.shadowBlur = 0
            ctx.shadowBlur = 6
            // ctx.shadowColor = brick.powerUpType.color
            ctx.shadowColor = hexToRgba(brick.powerUpType.color, 0.5)
            
            ctx.beginPath()
            ctx.arc(brick.x + brick.width / 2, brick.y + brick.height / 2, 7, 0, Math.PI * 2)
            // ctx.fillStyle = brick.powerUpType.color
            ctx.fillStyle = hexToRgba(brick.powerUpType.color, 0.6)
            ctx.fill()

            const pulse = Math.sin(Date.now() / 200) * 3 + 4
            ctx.beginPath()
            ctx.arc(brick.x + brick.width / 2, brick.y + brick.height / 2, 7 + pulse, 0, Math.PI * 2)
            // ctx.strokeStyle = brick.powerUpType.color
            ctx.strokeStyle = hexToRgba(brick.powerUpType.color, 0.5)
            ctx.globalAlpha = 0.8 - pulse/15
            ctx.lineWidth = 1.5
            ctx.stroke()
            ctx.globalAlpha = 1
            
            ctx.shadowBlur = 0
          }

          ctx.restore()
        }
      })
    })

    updateParticles(ctx)

    if (isPlaying && !isPaused) {
      setActivePowerUps((prev) => {
        const updated: PowerUp[] = []
        
        prev.forEach((powerUp) => {
          if (powerUp.collected) {
            return 
          }

          powerUp.y += powerUp.dy
          powerUp.x += Math.sin(powerUp.y / 30) * 0.5
          
          powerUp.rotation = (powerUp.rotation + 2) % 360
          powerUp.pulse = (powerUp.pulse + 0.05) % (2 * Math.PI)

          if (
            powerUp.y + powerUp.height >= paddle.y - 5 &&
            powerUp.y <= paddle.y + paddle.height + 5 &&
            powerUp.x + powerUp.width >= paddle.x - 5 &&
            powerUp.x <= paddle.x + paddle.width + 5
          ) {
            powerUp.collected = true
            playPowerUpSound()
            applyPowerUp(powerUp)
            return 
          }

          if (powerUp.y > canvas.height + 50) {
            return 
          }
          
          updated.push(powerUp)
        })

        return updated
      })
    }

    activePowerUps.forEach((powerUp) => {
      if (powerUp.collected) {
        return
      }

      ctx.save()
      ctx.translate(powerUp.x + powerUp.width / 2, powerUp.y + powerUp.height / 2)
      ctx.rotate(powerUp.rotation * Math.PI / 180)

      const glowIntensity = 15 + Math.sin(powerUp.pulse) * 5
      ctx.shadowBlur = glowIntensity
      ctx.shadowColor = powerUp.color

      ctx.fillStyle = powerUp.color
      ctx.fillRect(-powerUp.width / 2, -powerUp.height / 2, powerUp.width, powerUp.height)

      ctx.shadowBlur = glowIntensity * 0.7
      ctx.fillRect(-powerUp.width / 2, -powerUp.height / 2, powerUp.width, powerUp.height)
    
      ctx.fillStyle = '#FFFFFF'
      ctx.globalAlpha = 0.7
      ctx.fillRect(-powerUp.width / 4, -powerUp.height / 4, powerUp.width / 2, powerUp.height / 2)
      ctx.globalAlpha = 1

      ctx.restore()
    })

    if (paddle.hasPowerUp && paddle.powerUpTimer > 0 && !isPaused) {
      paddle.powerUpTimer -= 16
      setPowerUpTimer(Math.ceil(paddle.powerUpTimer / 1000))

      if (paddle.powerUpTimer <= 0) {
        resetPowerUps()
      }
    }

    if (isPlaying && !isPaused) {
      ball.x += ball.dx
      ball.y += ball.dy

      if (ball.x + ball.radius > canvas.width || ball.x - ball.radius < 0) {
        ball.dx = -ball.dx
        ball.dy += (Math.random() - 0.5) * 0.3
      }

      const topBrickY = getTopMostBrickY()
      const TOP_BOUNCE_Y = topBrickY - 5 

      if (ball.y - ball.radius < TOP_BOUNCE_Y) {
        ball.y = TOP_BOUNCE_Y + ball.radius 
        ball.dy = -ball.dy
        ball.dx += (Math.random() - 0.5) * 0.3
      }


      if (
        ball.y + ball.radius > paddle.y &&
        ball.y - ball.radius < paddle.y + paddle.height &&
        ball.x + ball.radius > paddle.x &&
        ball.x - ball.radius < paddle.x + paddle.width
      ) {
        const hitPoint = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2)
        const angle = (hitPoint * Math.PI) / 3
        const speed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy)

        ball.dx = speed * Math.sin(angle)
        ball.dy = -speed * Math.cos(angle)
        
        playPaddleHitSound()
      }

      checkCollisions()

      if (ball.y + ball.radius > canvas.height) {
        const newLives = lives - 1
        setLives(newLives)

        if (newLives <= 0) {
          playGameOverSound()
          displayMessage("Game Over!")
          setIsPlaying(false)
          setGameStarted(false)
        } else {
          ball.x = canvas.width / 2
          ball.y = canvas.height - 50

          const baseSpeed = 5 + (level - 1) * 0.5
          ball.dx = baseSpeed * (Math.random() > 0.5 ? 1 : -1)
          ball.dy = -baseSpeed

          paddle.width = 100
          paddle.x = canvas.width / 2 - paddle.width / 2
          paddle.hasPowerUp = false
          paddle.powerUpType = null

          setActivePowerUps([])
          setShowPowerUpIndicator(false)

          setIsPlaying(false)
          setTimeout(() => setIsPlaying(true), 1000)
        }
      }
    }

    animationRef.current = requestAnimationFrame(gameLoop)
  }, [isPlaying, isPaused, bricks, lives, level, score, highScore])

  useEffect(() => {
    if (gameStarted) {
      animationRef.current = requestAnimationFrame(gameLoop)
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [gameStarted, gameLoop])

  const togglePause = () => {
    if (gameStarted && isPlaying) {
      if (isPaused) {
        setIsPaused(false)
        setIsAutoPaused(false)
      } else {
        setIsPaused(true)
        setIsAutoPaused(false)
      }
    }
  }

  const pauseGame = () => {
    if (gameStarted && isPlaying && !isPaused) {
      setIsPaused(true)
      setIsAutoPaused(true) 
    }
  }

  const resumeGame = () => {
    if (gameStarted && isPlaying && isPaused) {
      setIsPaused(false)
      setIsAutoPaused(false)
    }
  }

  const handlePointerMove = (clientX: number) => {
    if (isPlaying && !isPaused) {
      const canvas = canvasRef.current
      if (!canvas) return

      const rect = canvas.getBoundingClientRect()
      const relativeX = clientX - rect.left
      
      const scaleX = isFullscreen ? CANVAS_WIDTH / rect.width : 1
      const gameX = relativeX * scaleX

      if (gameX > 0 && gameX < CANVAS_WIDTH) {
        const paddle = paddleRef.current
        paddle.x = gameX - paddle.width / 2

        if (paddle.x < 0) paddle.x = 0
        if (paddle.x + paddle.width > CANVAS_WIDTH) {
          paddle.x = CANVAS_WIDTH - paddle.width
        }
      }
    }
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    handlePointerMove(e.clientX)
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    if (e.touches.length > 0) {
      handlePointerMove(e.touches[0].clientX)
    }
  }

  const handleMouseLeave = (e: React.MouseEvent) => {
    if (gameStarted && isPlaying && !showLevelTransition && !isPaused) {
      if (pauseTimeoutRef.current) {
        clearTimeout(pauseTimeoutRef.current)
      }
      
      pauseTimeoutRef.current = setTimeout(() => {
        pauseGame()
      }, 1200)
    }
  }

  const handleMouseEnter = (e: React.MouseEvent) => {
    if (pauseTimeoutRef.current) {
      clearTimeout(pauseTimeoutRef.current)
      pauseTimeoutRef.current = null
    }
    
    if (gameStarted && isPlaying && isPaused && isAutoPaused) {
      resumeGame()
    }
  }

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault()
        togglePause()
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => {
      window.removeEventListener('keydown', handleKeyPress)
    }
  }, [gameStarted, isPlaying, isPaused])

  useEffect(() => {
    const gameContainer = canvasRef.current?.parentElement
    if (!gameContainer) return

    const handleNativeMouseEnter = () => {

      if (pauseTimeoutRef.current) {
        clearTimeout(pauseTimeoutRef.current)
        pauseTimeoutRef.current = null
      }
      
      if (gameStarted && isPlaying && isPaused && isAutoPaused) {
        setIsPaused(false)
        setIsAutoPaused(false)
      }
    }

    const handleNativeMouseLeave = () => {
      if (gameStarted && isPlaying && !showLevelTransition && !isPaused) {

        if (pauseTimeoutRef.current) {
          clearTimeout(pauseTimeoutRef.current)
        }
        

        pauseTimeoutRef.current = setTimeout(() => {
          setIsPaused(true)
          setIsAutoPaused(true)
        }, 1200)
      }
    }

    gameContainer.addEventListener('mouseenter', handleNativeMouseEnter)
    gameContainer.addEventListener('mouseleave', handleNativeMouseLeave)

    return () => {
      gameContainer.removeEventListener('mouseenter', handleNativeMouseEnter)
      gameContainer.removeEventListener('mouseleave', handleNativeMouseLeave)
      
      if (pauseTimeoutRef.current) {
        clearTimeout(pauseTimeoutRef.current)
        pauseTimeoutRef.current = null
      }
    }
  }, [gameStarted, isPlaying, isPaused, isAutoPaused, showLevelTransition])


  const startGame = () => {
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume()
    }

    setScore(0)
    setLevel(1)
    setLives(3)
    setGameStarted(true)
    setIsPlaying(true)
    setIsPaused(false)
    setIsAutoPaused(false)
    setShowMessage(false)

    const ball = ballRef.current
    const paddle = paddleRef.current

    ball.x = CANVAS_WIDTH / 2
    ball.y = CANVAS_HEIGHT - 50
    ball.dx = 5
    ball.dy = -5
    ball.speedMultiplier = 1
    ball.trail = []

    paddle.width = 100
    paddle.x = CANVAS_WIDTH / 2 - paddle.width / 2
    paddle.hasPowerUp = false
    paddle.powerUpType = null

    setActivePowerUps([])
    setShowPowerUpIndicator(false)


    setShowControls(true)
    setTimeout(() => {
      setShowControls(false)
    }, 5000)

    createBricks()
  }


  useEffect(() => {
    createBricks()
  }, [createBricks])


  useEffect(() => {
    const progressInterval = setInterval(() => {
      setLoadingProgress(prev => {
        const newProgress = prev + Math.random() * 15 + 5
        if (newProgress >= 100) {
          clearInterval(progressInterval)
          setTimeout(() => {
            setLoadingFadeOut(true)
          }, 300)
          setTimeout(() => {
            setIsLoading(false)
          }, 900)
          return 100
        }
        return newProgress
      })
    }, 150)

    return () => clearInterval(progressInterval)
  }, [])


  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const preventScroll = (e: TouchEvent) => {
      e.preventDefault()
    }

    canvas.addEventListener('touchstart', preventScroll, { passive: false })
    canvas.addEventListener('touchmove', preventScroll, { passive: false })

    return () => {
      canvas.removeEventListener('touchstart', preventScroll)
      canvas.removeEventListener('touchmove', preventScroll)
    }
  }, [gameStarted])

  if (isLoading) {
    return (
      <>
      <div className={`fixed inset-0 z-[-1] ${isDarkMode ? "bg-[#0a0a1a]" : "bg-[#f0f0f8]"}`} />
      <div className={`min-h-screen flex items-center justify-center relative overflow-hidden transition-opacity duration-500 ${loadingFadeOut ? 'opacity-0' : 'opacity-100'} ${isDarkMode ? "bg-[#0a0a1a]" : "bg-[#f0f0f8]"}`}>
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: `linear-gradient(${isDarkMode ? "rgba(0, 255, 225, 0.1)" : "rgba(0, 153, 255, 0.1)"} 1px, transparent 1px), linear-gradient(90deg, ${isDarkMode ? "rgba(0, 255, 225, 0.1)" : "rgba(0, 153, 255, 0.1)"} 1px, transparent 1px)`,
            backgroundSize: "30px 30px",
            animation: "gridMove 4s linear infinite",
          }}
        />

        {/* Central Loading Animation */}
        <div className="relative z-10 flex flex-col items-center">
          {/* Main Logo */}
          <div className="mb-8">
            <h1 className="text-4xl md:text-6xl font-bold bg-gradient-to-r from-[#00ffe1] via-[#ff00aa] to-[#ffcc00] bg-clip-text text-transparent animate-pulse text-center">
              BLOCKS BLOCKER
            </h1>
          </div>

          {/* Neon Loading Rings */}
          <div className="relative w-32 h-32 mb-8">
            {/* Outer Ring */}
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#00ffe1] animate-spin" 
                 style={{animationDuration: '2s'}} />
            
            {/* Middle Ring */}
            <div className="absolute inset-3 rounded-full border-4 border-transparent border-r-[#ff00aa] animate-spin" 
                 style={{animationDuration: '1.5s', animationDirection: 'reverse'}} />
            
            {/* Inner Ring */}
            <div className="absolute inset-6 rounded-full border-4 border-transparent border-b-[#ffcc00] animate-spin" 
                 style={{animationDuration: '1s'}} />

            {/* Center Pulse */}
            <div className="absolute inset-10 rounded-full bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] animate-pulse" 
                 style={{boxShadow: '0 0 20px rgba(0, 255, 225, 0.5)'}} />
          </div>

          {/* Loading Text */}
          <div className={`text-lg md:text-xl font-medium mb-4 ${isDarkMode ? "text-white" : "text-[#121225]"} opacity-80`}>
            {loadingProgress < 30 ? 'Initializing Game...' : 
             loadingProgress < 60 ? 'Loading Assets...' : 
             loadingProgress < 90 ? 'Preparing Canvas...' : 
             'Almost Ready...'}
          </div>

          {/* Progress Bar */}
          <div className="w-64 h-2 bg-gray-700 rounded-full mb-4 overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-[#00ffe1] via-[#ff00aa] to-[#ffcc00] rounded-full transition-all duration-300 ease-out"
              style={{
                width: `${loadingProgress}%`,
                boxShadow: '0 0 10px rgba(0, 255, 225, 0.5)'
              }}
            />
          </div>

          {/* Progress Percentage */}
          <div className={`text-sm font-mono mb-4 ${isDarkMode ? "text-[#00ffe1]" : "text-[#0099ff]"}`}>
            {Math.floor(loadingProgress)}%
          </div>

          {/* Progress Dots */}
          <div className="flex space-x-2">
            <div className="w-3 h-3 bg-[#00ffe1] rounded-full animate-bounce" style={{animationDelay: '0s'}} />
            <div className="w-3 h-3 bg-[#ff00aa] rounded-full animate-bounce" style={{animationDelay: '0.2s'}} />
            <div className="w-3 h-3 bg-[#ffcc00] rounded-full animate-bounce" style={{animationDelay: '0.4s'}} />
          </div>

          {/* Floating Particles */}
          <div className="absolute inset-0 pointer-events-none">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 bg-[#00ffe1] rounded-full opacity-60"
                style={{
                  left: `${20 + i * 10}%`,
                  top: `${30 + (i % 3) * 20}%`,
                  animation: `float 3s ease-in-out infinite ${i * 0.5}s`,
                  boxShadow: '0 0 10px rgba(0, 255, 225, 0.8)'
                }}
              />
            ))}
            {[...Array(6)].map((_, i) => (
              <div
                key={i + 8}
                className="absolute w-1.5 h-1.5 bg-[#ff00aa] rounded-full opacity-70"
                style={{
                  right: `${15 + i * 12}%`,
                  bottom: `${25 + (i % 2) * 25}%`,
                  animation: `float 2.5s ease-in-out infinite ${i * 0.3}s reverse`,
                  boxShadow: '0 0 8px rgba(255, 0, 170, 0.8)'
                }}
              />
            ))}
          </div>

          {/* Glowing Orbs */}
          <div className="absolute top-1/4 left-1/4 w-16 h-4 bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] rounded-full opacity-30 blur-sm animate-pulse" />
          <div className="absolute bottom-1/4 right-1/4 w-20 h-5 bg-gradient-to-r from-[#ff00aa] to-[#ffcc00] rounded-full opacity-25 blur-sm animate-pulse" style={{animationDelay: '1s'}} />
        </div>

        {/* CSS Animations */}
        <style jsx>{`
          @keyframes gridMove {
            0% { transform: translate(0, 0); }
            100% { transform: translate(30px, 30px); }
          }
          
          @keyframes float {
            0%, 100% { transform: translateY(0px) rotate(0deg); }
            25% { transform: translateY(-20px) rotate(90deg); }
            50% { transform: translateY(-10px) rotate(180deg); }
            75% { transform: translateY(-15px) rotate(270deg); }
          }
        `}</style>
      </div>
      </>
    )
  }

      return (
      <div
        className={`min-h-screen flex items-center justify-center relative overflow-hidden transition-colors duration-500 ${
          isDarkMode ? "bg-[#0a0a1a]" : "bg-[#f0f0f8]"
        }`}
        style={{ fontFamily: 'Solway, serif' }}
      >
      {/* Enhanced Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Animated Grid */}
        <div
          className="absolute inset-0 opacity-20 animate-pulse"
          style={{
            backgroundImage: `linear-gradient(${isDarkMode ? "rgba(0, 255, 225, 0.03)" : "rgba(0, 153, 255, 0.05)"} 1px, transparent 1px), linear-gradient(90deg, ${isDarkMode ? "rgba(0, 255, 225, 0.03)" : "rgba(0, 153, 255, 0.05)"} 1px, transparent 1px)`,
            backgroundSize: "20px 20px",
          }}
        />

        {/* Floating Geometric Shapes */}
        <div className="absolute top-10 left-10 pointer-events-auto">
          <div className={`w-16 h-16 border-2 rotate-45 transition-all duration-500 hover:scale-110 hover:rotate-90 ${isDarkMode ? 'border-[#00ffe1] hover:shadow-[0_0_20px_rgba(0,255,225,0.6)]' : 'border-[#0099ff] hover:shadow-[0_0_20px_rgba(0,153,255,0.6)]'} opacity-20 hover:opacity-60`} 
               style={{animation: 'float 6s ease-in-out infinite'}} />
        </div>

        <div className="absolute top-32 right-16 pointer-events-auto">
          <div className={`w-12 h-12 rounded-full border-2 transition-all duration-500 hover:scale-125 ${isDarkMode ? 'border-[#ff00aa] hover:shadow-[0_0_25px_rgba(255,0,170,0.7)]' : 'border-[#e1005a] hover:shadow-[0_0_25px_rgba(225,0,90,0.7)]'} opacity-25 hover:opacity-70`}
               style={{animation: 'float 8s ease-in-out infinite reverse'}} />
        </div>

        <div className="absolute bottom-20 left-20 pointer-events-auto">
          <div className={`w-10 h-10 transition-all duration-500 hover:scale-150 hover:rotate-180 ${isDarkMode ? 'bg-[#ffcc00] hover:shadow-[0_0_30px_rgba(255,204,0,0.8)]' : 'bg-[#ffa000] hover:shadow-[0_0_30px_rgba(255,160,0,0.8)]'} opacity-15 hover:opacity-60 clip-path-hexagon`}
               style={{animation: 'float 7s ease-in-out infinite', clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)'}} />
        </div>

        {/* Circuit Lines */}
        <svg className="absolute top-0 left-0 w-full h-full opacity-10" style={{zIndex: -1}}>
          <defs>
            <linearGradient id="circuitGradient1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isDarkMode ? "#00ffe1" : "#0099ff"} stopOpacity="0.3" />
              <stop offset="50%" stopColor={isDarkMode ? "#ff00aa" : "#e1005a"} stopOpacity="0.5" />
              <stop offset="100%" stopColor={isDarkMode ? "#ffcc00" : "#ffa000"} stopOpacity="0.3" />
            </linearGradient>
          </defs>
          
          {/* Animated Circuit Paths */}
          <path d="M0,100 Q200,50 400,100 T800,100" 
                stroke="url(#circuitGradient1)" 
                strokeWidth="2" 
                fill="none" 
                opacity="0.3"
                style={{animation: 'pathPulse 4s ease-in-out infinite'}} />
          
          <path d="M100,0 Q150,200 200,400 T300,600" 
                stroke="url(#circuitGradient1)" 
                strokeWidth="1.5" 
                fill="none" 
                opacity="0.2"
                style={{animation: 'pathPulse 6s ease-in-out infinite reverse'}} />
        </svg>

        {/* Floating Orbs */}
        <div className="absolute top-1/4 right-1/4 pointer-events-auto">
          <div className={`w-6 h-6 rounded-full transition-all duration-700 hover:scale-200 ${isDarkMode ? 'bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] hover:shadow-[0_0_40px_rgba(0,255,225,0.9)]' : 'bg-gradient-to-r from-[#0099ff] to-[#e1005a] hover:shadow-[0_0_40px_rgba(0,153,255,0.9)]'} opacity-20 hover:opacity-80 blur-sm hover:blur-none`}
               style={{animation: 'orbitFloat 10s linear infinite'}} />
        </div>

        <div className="absolute bottom-1/3 right-1/5 pointer-events-auto">
          <div className={`w-4 h-4 rounded-full transition-all duration-700 hover:scale-300 ${isDarkMode ? 'bg-gradient-to-r from-[#ff00aa] to-[#ffcc00] hover:shadow-[0_0_35px_rgba(255,0,170,0.9)]' : 'bg-gradient-to-r from-[#e1005a] to-[#ffa000] hover:shadow-[0_0_35px_rgba(225,0,90,0.9)]'} opacity-15 hover:opacity-75 blur-sm hover:blur-none`}
               style={{animation: 'orbitFloat 8s linear infinite reverse'}} />
        </div>

        {/* Modern Tech Lines */}
        <div className="absolute top-1/2 left-0 w-full h-px opacity-10">
          <div className={`h-full w-full bg-gradient-to-r from-transparent via-[#00ffe1] to-transparent transition-all duration-1000 hover:opacity-50 hover:shadow-[0_0_10px_rgba(0,255,225,0.5)]`}
               style={{animation: 'techLineGlow 5s ease-in-out infinite'}} />
        </div>

        <div className="absolute top-0 left-1/3 w-px h-full opacity-10">
          <div className={`w-full h-full bg-gradient-to-b from-transparent via-[#ff00aa] to-transparent transition-all duration-1000 hover:opacity-50 hover:shadow-[0_0_10px_rgba(255,0,170,0.5)]`}
               style={{animation: 'techLineGlow 7s ease-in-out infinite reverse'}} />
        </div>

        {/* Corner Decorative Elements */}
        <div className="absolute top-5 right-5 pointer-events-auto">
          <div className={`w-3 h-12 transition-all duration-500 hover:scale-110 hover:rotate-12 ${isDarkMode ? 'bg-[#00ffe1] hover:shadow-[0_0_15px_rgba(0,255,225,0.8)]' : 'bg-[#0099ff] hover:shadow-[0_0_15px_rgba(0,153,255,0.8)]'} opacity-20 hover:opacity-70 transform rotate-45`} />
          <div className={`w-12 h-3 transition-all duration-500 hover:scale-110 hover:-rotate-12 ${isDarkMode ? 'bg-[#00ffe1] hover:shadow-[0_0_15px_rgba(0,255,225,0.8)]' : 'bg-[#0099ff] hover:shadow-[0_0_15px_rgba(0,153,255,0.8)]'} opacity-20 hover:opacity-70 transform rotate-45 -mt-1.5 ml-1.5`} />
        </div>

        <div className="absolute bottom-5 left-5 pointer-events-auto">
          <div className={`w-8 h-8 border-2 transition-all duration-500 hover:scale-125 hover:rotate-45 ${isDarkMode ? 'border-[#ffcc00] hover:shadow-[0_0_20px_rgba(255,204,0,0.8)]' : 'border-[#ffa000] hover:shadow-[0_0_20px_rgba(255,160,0,0.8)]'} opacity-15 hover:opacity-65 transform rotate-12`}
               style={{clipPath: 'polygon(20% 0%, 80% 0%, 100% 20%, 100% 80%, 80% 100%, 20% 100%, 0% 80%, 0% 20%)'}} />
        </div>

        {/* Particle Trail */}
        <div className="absolute inset-0">
          {[...Array(12)].map((_, i) => (
            <div
              key={i}
              className={`absolute w-1 h-1 rounded-full transition-all duration-500 hover:scale-500 ${
                i % 3 === 0 ? `bg-[#00ffe1] hover:shadow-[0_0_10px_rgba(0,255,225,1)]` :
                i % 3 === 1 ? `bg-[#ff00aa] hover:shadow-[0_0_10px_rgba(255,0,170,1)]` :
                `bg-[#ffcc00] hover:shadow-[0_0_10px_rgba(255,204,0,1)]`
              } opacity-30 hover:opacity-100 pointer-events-auto`}
              style={{
                left: `${10 + (i * 7)}%`,
                top: `${15 + (i % 4) * 20}%`,
                animation: `particleFloat ${4 + i * 0.5}s ease-in-out infinite ${i * 0.2}s`,
              }}
            />
          ))}
        </div>
      </div>

      {/* CSS Animations for Background Elements */}
      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(180deg); }
        }
        
        @keyframes orbitFloat {
          0% { transform: translateX(0px) translateY(0px); }
          25% { transform: translateX(15px) translateY(-10px); }
          50% { transform: translateX(0px) translateY(-20px); }
          75% { transform: translateX(-15px) translateY(-10px); }
          100% { transform: translateX(0px) translateY(0px); }
        }
        
        @keyframes pathPulse {
          0%, 100% { stroke-opacity: 0.1; }
          50% { stroke-opacity: 0.4; }
        }
        
        @keyframes techLineGlow {
          0%, 100% { opacity: 0.1; transform: scaleY(1); }
          50% { opacity: 0.3; transform: scaleY(1.2); }
        }
        
        @keyframes particleFloat {
          0%, 100% { transform: translateY(0px) scale(1); opacity: 0.3; }
          33% { transform: translateY(-15px) scale(1.2); opacity: 0.6; }
          66% { transform: translateY(-5px) scale(0.8); opacity: 0.4; }
        }
      `}</style>

              {/* Control Buttons */}
        <div className={`absolute ${isFullscreen ? "top-16 right-2" : "top-20 right-5"} flex gap-2 z-50`}>
          {/* Pause Button */}
          {gameStarted && (
            <button
              onClick={togglePause}
              onTouchStart={(e) => e.stopPropagation()}
              className={`w-12 h-12 md:w-10 md:h-10 rounded-full border-2 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 touch-manipulation ${
                isDarkMode
                  ? "bg-[#121225] border-[#00ffe1] shadow-[0_0_10px_rgba(0,255,225,0.3)]"
                  : "bg-white border-[#0099ff] shadow-[0_0_10px_rgba(0,153,255,0.3)]"
              }`}
              title={isPaused ? "Resume Game (Space)" : "Pause Game (Space)"}
            >
            <svg className={`w-6 h-6 ${isDarkMode ? "fill-[#00ffe1]" : "fill-[#0099ff]"}`} viewBox="0 0 24 24">
              <path
                d={
                  isPaused
                    ? "M8,5.14V19.14L19,12.14L8,5.14Z"
                    : "M14,19H18V5H14M6,19H10V5H6V19Z"
                }
              />
            </svg>
          </button>
        )}

        {/* Sound Toggle */}
        <button
          onClick={() => {
            setIsSoundOn(!isSoundOn)

            if (!isSoundOn && audioContextRef.current && audioContextRef.current.state === 'suspended') {
              audioContextRef.current.resume()
            }
          }}
          onTouchStart={(e) => e.stopPropagation()}
          className={`w-12 h-12 md:w-10 md:h-10 rounded-full border-2 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 touch-manipulation ${
            isDarkMode
              ? `bg-[#121225] border-[#00ffe1] shadow-[0_0_10px_rgba(0,255,225,0.3)] ${!isSoundOn ? 'opacity-50' : ''}`
              : `bg-white border-[#0099ff] shadow-[0_0_10px_rgba(0,153,255,0.3)] ${!isSoundOn ? 'opacity-50' : ''}`
          }`}
          title={isSoundOn ? "Turn Sound Off" : "Turn Sound On"}
        >
          <svg className={`w-6 h-6 ${isDarkMode ? "fill-[#00ffe1]" : "fill-[#0099ff]"}`} viewBox="0 0 24 24">
            <path
              d={
                isSoundOn
                  ? "M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z"
                  : "M12,4L9.91,6.09L12,8.18M4.27,3L3,4.27L7.73,9H3V15H7L12,20V13.27L16.25,17.53C15.58,18.04 14.83,18.46 14,18.7V20.77C15.38,20.45 16.63,19.82 17.68,18.96L19.73,21L21,19.73L12,10.73M19,12C19,12.94 18.8,13.82 18.46,14.64L19.97,16.15C20.62,14.91 21,13.5 21,12C21,7.72 18,4.14 14,3.23V5.29C16.89,6.15 19,8.83 19,12M16.5,12C16.5,10.23 15.5,8.71 14,7.97V10.18L16.45,12.63C16.5,12.43 16.5,12.21 16.5,12Z"
              }
            />
          </svg>
        </button>

        {/* Fullscreen Toggle */}
        <button
          onClick={() => setIsFullscreen(!isFullscreen)}
          onTouchStart={(e) => e.stopPropagation()}
          className={`w-12 h-12 md:w-10 md:h-10 rounded-full border-2 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 touch-manipulation ${
            isDarkMode
              ? "bg-[#121225] border-[#00ffe1] shadow-[0_0_10px_rgba(0,255,225,0.3)]"
              : "bg-white border-[#0099ff] shadow-[0_0_10px_rgba(0,153,255,0.3)]"
          }`}
          title="Toggle Fullscreen"
        >
          <svg className={`w-6 h-6 ${isDarkMode ? "fill-[#00ffe1]" : "fill-[#0099ff]"}`} viewBox="0 0 24 24">
            <path
              d={
                isFullscreen
                  ? "M14,14H19V16H16V19H14V14M5,14H10V19H8V16H5V14M8,5H10V10H5V8H8V5M19,8V10H14V5H16V8H19Z"
                  : "M5,5H10V7H7V10H5V5M14,5H19V10H17V7H14V5M17,14H19V19H14V17H17V14M10,17V19H5V14H7V17H10Z"
              }
            />
          </svg>
        </button>

        {/* Theme Toggle */}
        <button
          onClick={() => setIsDarkMode(!isDarkMode)}
          onTouchStart={(e) => e.stopPropagation()}
          className={`w-12 h-12 md:w-10 md:h-10 rounded-full border-2 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 touch-manipulation ${
            isDarkMode
              ? "bg-[#121225] border-[#00ffe1] shadow-[0_0_10px_rgba(0,255,225,0.3)]"
              : "bg-white border-[#0099ff] shadow-[0_0_10px_rgba(0,153,255,0.3)]"
          }`}
          title="Toggle Theme"
        >
          <svg className={`w-6 h-6 ${isDarkMode ? "fill-[#00ffe1]" : "fill-[#0099ff]"}`} viewBox="0 0 24 24">
            <path
              d={
                isDarkMode
                  ? "M12,18C11.11,18 10.26,17.8 9.5,17.45C11.56,16.5 13,14.42 13,12C13,9.58 11.56,7.5 9.5,6.55C10.26,6.2 11.11,6 12,6A6,6 0 0,1 18,12A6,6 0 0,1 12,18M20,8.69V4H15.31L12,0.69L8.69,4H4V8.69L0.69,12L4,15.31V20H8.69L12,23.31L15.31,20H20V15.31L23.31,12L20,8.69Z"
                  : "M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z"
              }
            />
          </svg>
        </button>

        {/* Help/Guide Button */}
        <button
          onClick={() => setShowHelpModal(true)}
          onTouchStart={(e) => e.stopPropagation()}
          className={`w-12 h-12 md:w-10 md:h-10 rounded-full border-2 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 touch-manipulation ${
            isDarkMode
              ? "bg-[#121225] border-[#00ffe1] shadow-[0_0_10px_rgba(0,255,225,0.3)]"
              : "bg-white border-[#0099ff] shadow-[0_0_10px_rgba(0,153,255,0.3)]"
          }`}
          title="How to Play"
        >
          <svg className={`w-6 h-6 ${isDarkMode ? "fill-[#00ffe1]" : "fill-[#0099ff]"}`} viewBox="0 0 24 24">
            <path d="M11,18H13V16H11V18M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,6A4,4 0 0,0 8,10H10A2,2 0 0,1 12,8A2,2 0 0,1 14,10C14,12 11,11.75 11,15H13C13,12.75 16,12.5 16,10A4,4 0 0,0 12,6Z" />
          </svg>
        </button>
      </div>

             {/* Game Container */}
       <div
         className={`relative ${isFullscreen ? "w-screen h-screen" : "w-full max-w-[800px] h-[60vh] min-h-[400px] md:h-[600px]"} ${!isFullscreen ? "rounded-2xl mx-4" : ""} overflow-hidden shadow-2xl transition-all duration-300 ${
           isDarkMode
             ? "shadow-[0_0_20px_rgba(0,255,225,0.2),0_0_60px_rgba(0,255,225,0.1)]"
             : "shadow-[0_0_20px_rgba(0,153,255,0.2),0_0_60px_rgba(0,153,255,0.1)]"
         }`}
       >
        {/* Start Screen */}
        {!gameStarted && (
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center z-50 ${
              isDarkMode ? "bg-[#121225]" : "bg-white"
            }`}
          >
            <h1
              className={`text-4xl md:text-6xl font-bold mb-5 bg-gradient-to-r from-[#00ffe1] via-[#ff00aa] to-[#ffcc00] bg-clip-text text-transparent animate-pulse text-center`}
            >
              BLOCKS BLOCKER
            </h1>
            <p
              className={`text-base md:text-xl mb-5 text-center max-w-2xl px-4 ${isDarkMode ? "text-white" : "text-[#121225]"} opacity-80`}
            >
              Navigate the digital realm and break through the neon barriers. Can you master all levels?
            </p>
            <div
              className={`text-lg md:text-2xl mb-8 px-6 md:px-8 py-3 rounded-2xl border ${
                isDarkMode
                  ? "text-[#ffcc00] border-[#ffcc00] bg-black/20"
                  : "text-[#ffa000] border-[#ffa000] bg-white/20"
              }`}
            >
              HIGH SCORE: {highScore}
            </div>
            <button
              onClick={startGame}
              onTouchStart={(e) => e.stopPropagation()}
              className="text-base md:text-lg font-bold px-8 md:px-10 py-3 md:py-4 rounded-full bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] text-[#0a0a1a] transition-all duration-300 hover:scale-105 active:scale-95 hover:shadow-lg uppercase tracking-wider relative overflow-hidden touch-manipulation"
            >
              <span className="relative z-10">Play Game</span>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent transform -skew-x-12 -translate-x-full hover:translate-x-full transition-transform duration-700"></div>
            </button>

            {/* Enhanced Decorative Elements */}
            <div className="absolute top-1/4 left-1/4 w-20 h-6 bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] rounded shadow-lg shadow-[#00ffe1]/20 animate-float" 
                 style={{animation: 'float 6s ease-in-out infinite alternate'}} />
            <div className="absolute top-1/3 right-1/4 w-20 h-6 bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] rounded shadow-lg shadow-[#ff00aa]/20 animate-float" 
                 style={{animation: 'float 6s ease-in-out infinite alternate', animationDelay: '1s'}} />
            <div className="absolute bottom-1/4 left-1/3 w-20 h-6 bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] rounded shadow-lg shadow-[#00ffe1]/20 animate-float" 
                 style={{animation: 'float 6s ease-in-out infinite alternate', animationDelay: '0.5s'}} />
            <div className="absolute bottom-1/3 right-1/5 w-5 h-5 bg-[#ffcc00] rounded-full shadow-lg shadow-[#ffcc00]/30 animate-bounce" 
                 style={{animation: 'bounce 4s infinite ease-in-out'}} />
            <div className="absolute top-1/4 left-1/3 w-5 h-5 bg-[#ffcc00] rounded-full shadow-lg shadow-[#ffcc00]/30 animate-bounce" 
                 style={{animation: 'bounce 4s infinite ease-in-out', animationDelay: '1s'}} />
          </div>
        )}

                {/* Game Header */}
        <div
          className={`absolute top-0 left-0 w-full ${isFullscreen ? "p-2" : "p-2 md:p-4"} flex justify-between items-center z-20 backdrop-blur-sm ${isFullscreen ? "h-16" : ""} ${
            isDarkMode
              ? "bg-gradient-to-b from-[rgba(10,10,26,0.9)] to-transparent"
              : "bg-gradient-to-b from-[rgba(240,240,248,0.9)] to-transparent"
          }`}
        >
          <div
            className={`${isFullscreen ? "text-xl" : "text-lg md:text-2xl"} font-bold uppercase tracking-wider ${
              isDarkMode ? "text-[#00ffe1]" : "text-[#0099ff]"
            } animate-pulse`}
          >
            Blocks Blocker
          </div>
          <div className={`flex ${isFullscreen ? "gap-2 md:gap-3" : "gap-3 md:gap-5"}`}>
            <div className="text-center">
              <div
                className={`text-xs uppercase tracking-wide opacity-70 ${isDarkMode ? "text-white" : "text-[#121225]"}`}
              >
                Score
              </div>
              <div className={`${isFullscreen ? "text-sm md:text-base" : "text-base md:text-lg"} font-bold ${isDarkMode ? "text-[#00ffe1]" : "text-[#0099ff]"}`}>{score}</div>
            </div>
            <div className="text-center">
              <div
                className={`text-xs uppercase tracking-wide opacity-70 ${isDarkMode ? "text-white" : "text-[#121225]"}`}
              >
                High Score
              </div>
              <div className={`${isFullscreen ? "text-sm md:text-base" : "text-base md:text-lg"} font-bold ${isDarkMode ? "text-[#ffcc00]" : "text-[#ffa000]"}`}>{highScore}</div>
            </div>
            <div className="text-center">
              <div
                className={`text-xs uppercase tracking-wide opacity-70 ${isDarkMode ? "text-white" : "text-[#121225]"}`}
              >
                Level
              </div>
              <div className={`${isFullscreen ? "text-sm md:text-base" : "text-base md:text-lg"} font-bold ${isDarkMode ? "text-[#ffcc00]" : "text-[#ffa000]"}`}>{level}</div>
            </div>
            <div className="text-center">
              <div
                className={`text-xs uppercase tracking-wide opacity-70 ${isDarkMode ? "text-white" : "text-[#121225]"}`}
              >
                Lives
              </div>
              <div className={`${isFullscreen ? "text-sm md:text-base" : "text-base md:text-lg"} font-bold ${isDarkMode ? "text-[#ff00aa]" : "text-[#e1005a]"}`}>{lives}</div>
            </div>
          </div>
        </div>

        {/* Game Canvas */}
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className={`block ${isDarkMode ? "bg-[#121225]" : "bg-white"} ${isPlaying && !isPaused ? "cursor-none" : ""} ${isFullscreen ? "absolute top-16" : ""} touch-none`}
          onMouseMove={handleMouseMove}
          onTouchMove={handleTouchMove}
          onTouchStart={handleTouchMove}
          style={{
            width: isFullscreen ? "100vw" : "100%",
            height: isFullscreen ? "calc(100vh - 4rem)" : "100%",
          }}
        />

        {/* Pause Overlay */}
        {isPaused && gameStarted && (
          <div
            className={`absolute inset-0 flex items-center justify-center z-40 ${
              isDarkMode ? "bg-[rgba(10,10,26,0.7)]" : "bg-[rgba(240,240,248,0.7)]"
            }`}
          >
            <div className="text-center">
              <div className="text-7xl font-bold mb-6 bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] bg-clip-text text-transparent">
                Paused
              </div>
              <div className={`text-lg ${isDarkMode ? "text-white" : "text-[#121225]"} opacity-70`}>
                {isAutoPaused 
                  ? "Move cursor back to game area to resume"
                  : "Press SPACE or click pause button to resume"
                }
              </div>
            </div>
          </div>
        )}

                {/* Enhanced Message Overlay */}
        {showMessage && (
          <div
            className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center p-8 rounded-2xl backdrop-blur-lg border z-50 min-w-[300px] max-w-[500px] ${
              isDarkMode
                ? "bg-[rgba(10,10,26,0.85)] border-[rgba(0,255,225,0.3)] text-white"
                : "bg-[rgba(240,240,248,0.9)] border-[rgba(0,153,255,0.3)] text-[#121225]"
            }`}
          >
            <div className="text-4xl font-bold mb-4 bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] bg-clip-text text-transparent uppercase">
              {messageText.split('!')[0] + (messageText.includes('!') ? '!' : '')}
            </div>
            {messageText.includes("Game Over") && (
              <>
                <div className="text-lg mb-2 opacity-80">Final Score: {score}</div>
                {score > highScore && (
                  <div className="text-lg mb-2 font-bold text-yellow-400">New High Score!</div>
                )}
                <div className="text-lg mb-6 opacity-80">High Score: {highScore}</div>
                <div className="flex gap-8 justify-center">
                  <button
                    onClick={() => {
                      setShowMessage(false)
                      setGameStarted(false)
                    }}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="px-8 py-3 rounded-full bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] text-[#0a0a1a] font-bold uppercase tracking-wider transition-all duration-300 hover:scale-105 active:scale-95 shadow-lg touch-manipulation"
                  >
                    Home
                  </button>
                  <button
                    onClick={() => {
                      setShowMessage(false)
                      startGame()
                    }}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="px-8 py-3 rounded-full bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] text-[#0a0a1a] font-bold uppercase tracking-wider transition-all duration-300 hover:scale-105 active:scale-95 shadow-lg touch-manipulation"
                  >
                    Play Again
                  </button>
                </div>
              </>
            )}
            {!messageText.includes("Game Over") && !messageText.includes("Paused") && (
              <div className="text-lg opacity-80">{messageText.includes('+') ? messageText : ''}</div>
            )}
          </div>
        )}

        {/* Power-up Indicator */}
        {showPowerUpIndicator && (
          <div
            className={`absolute bottom-5 left-5 flex items-center px-4 py-2 rounded-full backdrop-blur-sm border border-white/10 transition-all duration-300 ${
              isDarkMode ? "bg-[rgba(10,10,26,0.7)]" : "bg-[rgba(240,240,248,0.8)]"
            }`}
          >
            <div className="w-5 h-5 rounded-full mr-3 bg-green-500" />
            <div className={`text-sm font-medium mr-3 ${isDarkMode ? "text-white" : "text-[#121225]"}`}>
              {powerUpText}
            </div>
            <div className={`text-sm font-mono ${isDarkMode ? "text-white" : "text-[#121225]"}`}>{powerUpTimer}s</div>
          </div>
        )}

        {/* Level Transition */}
        {showLevelTransition && (
          <div
            className={`absolute inset-0 flex items-center justify-center z-40 ${
              isDarkMode ? "bg-[rgba(10,10,26,0.5)]" : "bg-[rgba(240,240,248,0.5)]"
            }`}
          >
            <div className="text-center">
              <h2 className="text-6xl font-bold mb-5 bg-gradient-to-r from-[#00ffe1] to-[#ff00aa] bg-clip-text text-transparent">
                Level {level}
              </h2>
              <p className={`text-2xl ${isDarkMode ? "text-[#ffcc00]" : "text-[#ffa000]"}`}>Get Ready!</p>
            </div>
          </div>
        )}

        {/* Controls Help */}
        {gameStarted && showControls && (
          <div
            className={`absolute bottom-5 right-5 px-4 py-2 rounded-full backdrop-blur-sm text-xs md:text-sm opacity-70 transition-all duration-1000 ${
              isDarkMode ? "bg-[rgba(10,10,26,0.7)] text-white" : "bg-[rgba(240,240,248,0.8)] text-[#121225]"
            }`}
          >
            <span className="hidden md:inline">Mouse: Control paddle • Space: Pause/Resume</span>
            <span className="md:hidden">Touch: Control paddle • Tap pause to resume</span>
          </div>
        )}
      </div>

      {/* How to Play Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-sm bg-black/50">
          <div
            className={`relative max-w-4xl w-full max-h-[90vh] overflow-y-auto rounded-2xl p-6 md:p-8 shadow-2xl border transition-all duration-300 custom-scrollbar ${
              isDarkMode
                ? "bg-[#121225] border-[#00ffe1]/30 text-white"
                : "bg-white border-[#0099ff]/30 text-[#121225]"
            }`}
          >
            {/* Close Button */}
            <button
              onClick={() => setShowHelpModal(false)}
              className={`absolute top-4 right-4 w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all duration-300 hover:scale-110 ${
                isDarkMode
                  ? "border-[#00ffe1] text-[#00ffe1] hover:bg-[#00ffe1]/10"
                  : "border-[#0099ff] text-[#0099ff] hover:bg-[#0099ff]/10"
              }`}
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            {/* Title */}
            <div className="text-center mb-8">
              <h2 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-[#00ffe1] via-[#ff00aa] to-[#ffcc00] bg-clip-text text-transparent mb-2">
                How to Play
              </h2>
              <p className="text-lg opacity-80">Master the Neon Breakout Game</p>
            </div>

            {/* Content Grid */}
            <div className="grid md:grid-cols-2 gap-8">
              {/* Game Basics */}
              <div className="space-y-6">
                <div>
                  <h3 className={`text-xl font-bold mb-3 ${isDarkMode ? "text-[#00ffe1]" : "text-[#0099ff]"}`}>
                    🎮 Game Basics
                  </h3>
                  <div className="space-y-2 text-sm opacity-80">
                    <p>• Use your mouse or touch to control the paddle</p>
                    <p>• Prevent the ball from falling off the screen</p>
                    <p>• Break all bricks to complete each level</p>
                    <p>• Press SPACE to pause/resume the game</p>
                    <p>• Each level increases in difficulty</p>
                  </div>
                </div>

                <div>
                  <h3 className={`text-xl font-bold mb-3 ${isDarkMode ? "text-[#ffcc00]" : "text-[#ffa000]"}`}>
                    🏆 Scoring System
                  </h3>
                  <div className="space-y-2 text-sm opacity-80">
                    <p>• Each brick: 10 points × current level</p>
                    <p>• Higher strength bricks = more points</p>
                    <p>• Bonus points for completing levels quickly</p>
                    <p>• Extra life power-ups don't give points</p>
                  </div>
                </div>

                <div>
                  <h3 className={`text-xl font-bold mb-3 ${isDarkMode ? "text-[#ff00aa]" : "text-[#e1005a]"}`}>
                    💡 Pro Tips
                  </h3>
                  <div className="space-y-2 text-sm opacity-80">
                    <p>• Aim for the edges of the paddle for angled shots</p>
                    <p>• Some bricks require multiple hits to break</p>
                    <p>• Game pauses when you move cursor away</p>
                    <p>• Use power-ups strategically</p>
                  </div>
                </div>
              </div>

              {/* Power-ups */}
              <div className="space-y-6">
                <div>
                  <h3 className={`text-xl font-bold mb-4 ${isDarkMode ? "text-[#00ffe1]" : "text-[#0099ff]"}`}>
                    ⚡ Power-ups Guide
                  </h3>
                  <div className="space-y-4">
                    {/* Green Power-up */}
                    <div className="flex items-center space-x-3 p-3 rounded-lg bg-black/20 border border-green-500/30">
                      <div className="w-6 h-6 bg-green-500 rounded-full shadow-lg shadow-green-500/50"></div>
                      <div>
                        <div className="font-bold text-green-400">Paddle Expand</div>
                        <div className="text-sm opacity-80">Makes your paddle wider for 10 seconds</div>
                      </div>
                    </div>

                    {/* Red Power-up */}
                    <div className="flex items-center space-x-3 p-3 rounded-lg bg-black/20 border border-red-500/30">
                      <div className="w-6 h-6 bg-red-500 rounded-full shadow-lg shadow-red-500/50"></div>
                      <div>
                        <div className="font-bold text-red-400">Paddle Shrink</div>
                        <div className="text-sm opacity-80">Makes your paddle smaller for 7 seconds</div>
                      </div>
                    </div>

                    {/* Blue Power-up */}
                    <div className="flex items-center space-x-3 p-3 rounded-lg bg-black/20 border border-blue-500/30">
                      <div className="w-6 h-6 bg-blue-500 rounded-full shadow-lg shadow-blue-500/50"></div>
                      <div>
                        <div className="font-bold text-blue-400">Slow Ball</div>
                        <div className="text-sm opacity-80">Slows down the ball for 8 seconds</div>
                      </div>
                    </div>

                    {/* Yellow Power-up */}
                    <div className="flex items-center space-x-3 p-3 rounded-lg bg-black/20 border border-yellow-500/30">
                      <div className="w-6 h-6 bg-yellow-500 rounded-full shadow-lg shadow-yellow-500/50"></div>
                      <div>
                        <div className="font-bold text-yellow-400">Fast Ball</div>
                        <div className="text-sm opacity-80">Speeds up the ball for 6 seconds</div>
                      </div>
                    </div>

                    {/* Magenta Power-up */}
                    <div className="flex items-center space-x-3 p-3 rounded-lg bg-black/20 border border-pink-500/30">
                      <div className="w-6 h-6 bg-pink-500 rounded-full shadow-lg shadow-pink-500/50"></div>
                      <div>
                        <div className="font-bold text-pink-400">Extra Life</div>
                        <div className="text-sm opacity-80">Gives you an additional life</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-gradient-to-r from-[#00ffe1]/10 to-[#ff00aa]/10 border border-[#00ffe1]/30">
                  <h4 className={`font-bold mb-2 ${isDarkMode ? "text-[#00ffe1]" : "text-[#0099ff]"}`}>
                    🎯 Power-up Strategy
                  </h4>
                  <div className="text-sm opacity-80 space-y-1">
                    <p>• Green & Blue power-ups are helpful</p>
                    <p>• Red & Yellow power-ups are challenging</p>
                    <p>• Pink power-ups are always beneficial</p>
                    <p>• Power-ups appear randomly from destroyed bricks</p>
                  </div>
                </div>
              </div>
            </div>

                         {/* Footer */}
             <div className="text-center mt-8 pt-6 border-t border-white/10">
               <p className="text-sm opacity-60">
                 Good luck breaking through the neon barriers! 🚀
               </p>
             </div>
           </div>
         </div>
       )}

      {/* Custom Scrollbar Styles */}
      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 12px;
        }
        
        .custom-scrollbar::-webkit-scrollbar-track {
          background: ${isDarkMode ? 'rgba(18, 18, 37, 0.3)' : 'rgba(240, 240, 248, 0.3)'};
          border-radius: 10px;
          border: 1px solid ${isDarkMode ? 'rgba(0, 255, 225, 0.1)' : 'rgba(0, 153, 255, 0.1)'};
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: linear-gradient(
            180deg, 
            ${isDarkMode ? '#00ffe1' : '#0099ff'} 0%, 
            ${isDarkMode ? '#ff00aa' : '#e1005a'} 50%, 
            ${isDarkMode ? '#ffcc00' : '#ffa000'} 100%
          );
          border-radius: 10px;
          border: 2px solid ${isDarkMode ? 'rgba(18, 18, 37, 0.5)' : 'rgba(240, 240, 248, 0.5)'};
          box-shadow: 0 0 10px ${isDarkMode ? 'rgba(0, 255, 225, 0.3)' : 'rgba(0, 153, 255, 0.3)'};
          transition: all 0.3s ease;
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: linear-gradient(
            180deg, 
            ${isDarkMode ? '#00ffe1' : '#0099ff'} 20%, 
            ${isDarkMode ? '#ff00aa' : '#e1005a'} 80%
          );
          box-shadow: 0 0 15px ${isDarkMode ? 'rgba(0, 255, 225, 0.5)' : 'rgba(0, 153, 255, 0.5)'};
          transform: scale(1.05);
        }
        
        .custom-scrollbar::-webkit-scrollbar-thumb:active {
          background: linear-gradient(
            180deg, 
            ${isDarkMode ? '#ff00aa' : '#e1005a'} 0%, 
            ${isDarkMode ? '#ffcc00' : '#ffa000'} 100%
          );
          box-shadow: 0 0 20px ${isDarkMode ? 'rgba(255, 0, 170, 0.6)' : 'rgba(225, 0, 90, 0.6)'};
        }
        
        .custom-scrollbar::-webkit-scrollbar-corner {
          background: ${isDarkMode ? 'rgba(18, 18, 37, 0.3)' : 'rgba(240, 240, 248, 0.3)'};
        }

        /* Firefox scrollbar styling */
        .custom-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: ${isDarkMode ? '#00ffe1 rgba(18, 18, 37, 0.3)' : '#0099ff rgba(240, 240, 248, 0.3)'};
        }

        /* Enhanced scrollbar glow effect */
        .custom-scrollbar::-webkit-scrollbar-thumb::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: linear-gradient(
            90deg,
            transparent 0%,
            ${isDarkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.3)'} 50%,
            transparent 100%
          );
          border-radius: 10px;
          animation: scrollbarShine 2s ease-in-out infinite;
        }

        @keyframes scrollbarShine {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
     </div>
   )
 }