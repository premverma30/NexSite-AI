import React from 'react'
import { AnimatePresence, motion } from "framer-motion" 
import { signInWithPopup } from 'firebase/auth'
import { auth, provider } from '../firebase'
import axios from "axios"
import { serverUrl } from '../App'
import { useDispatch } from 'react-redux'
import { setUserData } from '../redux/userSlice'
import { useLocation, useNavigate } from 'react-router-dom'

function LoginModal({ open, onClose }) {
    const dispatch = useDispatch()
    const navigate = useNavigate()
    const location = useLocation()

    const handleGoogleAuth = async () => {
        try {
            // signInWithPopup works reliably on localhost (signInWithRedirect does not)
            const result = await signInWithPopup(auth, provider)
            const { data } = await axios.post(`${serverUrl}/api/auth/google`, {
                name: result.user.displayName,
                email: result.user.email,
                avatar: result.user.photoURL
            }, { withCredentials: true })
            dispatch(setUserData(data.user))
            onClose()
            const requestedPath = location.state?.from;
            const returnTo = requestedPath
                ? `${requestedPath.pathname || ""}${requestedPath.search || ""}${requestedPath.hash || ""}`
                : "";
            navigate(returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")
                ? returnTo
                : "/dashboard", { replace: true })
        } catch (error) {
            console.log("Auth error:", error.message)
        }
    }

    return (
        <AnimatePresence>
            {open &&
                <motion.div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xl px-4"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                >
                    <motion.div
                        initial={{ scale: 0.88, opacity: 0, y: 60 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.9, opacity: 0, y: 40 }}
                        transition={{ duration: 0.45 }}
                        className="relative w-full max-w-md p-px rounded-3xl bg-linear-to-br from-purple-500/40 via-blue-500/30 to-transparent"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className='relative rounded-3xl bg-[#0b0b0b] border border-white/10 overflow-hidden'>
                            <button
                                className='absolute top-5 right-5 text-zinc-400 hover:text-white'
                                onClick={onClose}
                            >
                                X
                            </button>
                            <div className='px-8 pt-14 pb-10 text-center'>
                                <h2 className='text-2xl mb-6'>
                                    Welcome to <span className='text-purple-400'>NexSite.ai</span>
                                </h2>
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={handleGoogleAuth}
                                    className="w-full py-3 rounded-xl bg-white text-black font-semibold"
                                >
                                    Continue with Google
                                </motion.button>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>}
        </AnimatePresence>
    )
}

export default LoginModal