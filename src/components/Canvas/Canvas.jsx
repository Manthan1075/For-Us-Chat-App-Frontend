import React, { useRef, useState, useEffect } from "react";
import { ReactSketchCanvas } from "react-sketch-canvas";
import { Button } from "../ui/button";
import { Eraser, Redo, Undo, X, Palette } from "lucide-react";
import { getSocket } from "../../socket/socket";
import { useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { sendDrawing } from "../../services/messageServices.js";
import { SketchPicker } from "react-color";

function Canvas({ showCanvas, setMessage, replyTo }) {
    const canvasRef = useRef(null);
    const sendingRef = useRef(false);
    const [sending, setSending] = useState(false);
    const { conversationId: friendId } = useParams();
    const [color, setColor] = useState("#5145cd");
    const [strokeWidth, setStrokeWidth] = useState(4);
    const [eraseMode, setEraseMode] = useState(false);
    const [showPicker, setShowPicker] = useState(false);
    const colorPickerRef = useRef(null);
    const typingTimeout = useRef(null);

    useEffect(() => () => {
        clearTimeout(typingTimeout.current);
        getSocket()?.emit("drawing", { conversationId: friendId, drawing: false });
    }, [friendId]);

    useEffect(() => {
        if (!showPicker) return;

        function handleClickOutside(event) {
            if (
                colorPickerRef.current &&
                !colorPickerRef.current.contains(event.target)
            ) {
                setShowPicker(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showPicker]);

    const toggleEraser = () => {
        setEraseMode((prev) => !prev);
        canvasRef.current.eraseMode(!eraseMode);
    };

    const handleCanvasChange = () => {
        const socket = getSocket();
        if (!socket) return;

        clearTimeout(typingTimeout.current);

        socket.emit("drawing", {
            conversationId: friendId,
            drawing: true,
        });

        typingTimeout.current = setTimeout(() => {
            getSocket()?.emit("drawing", {
                conversationId: friendId,
                drawing: false,
            });
        }, 800);
    };

    const handleSendDrawing = async () => {
        if (sendingRef.current) return;
        sendingRef.current = true;
        setSending(true);
        try {
            const exportedImage = await canvasRef.current.exportImage("jpg");

            if (!exportedImage) {
                toast.error("Nothing to send. Draw something first!");
                return;
            }

            const response = await sendDrawing({ conversationId: friendId, image: exportedImage, repliedOf: replyTo });

            if (response?.success) {
                setMessage((prev) => prev.some((message) => message._id === response.data._id) ? prev : [...prev, response.data]);
                canvasRef.current.clearCanvas();
                showCanvas(false);
                toast.success("Drawing sent.");
            } else {
                toast.error(response?.message || "Failed to send drawing.");
            }
        } catch (error) {
            toast.error("An error occurred while sending drawing.");
            console.error(error);
        } finally {
            sendingRef.current = false;
            setSending(false);
        }
    };

    return (
        <div className="z-50 fixed inset-0 flex flex-col items-center justify-end bg-black/25 backdrop-blur-[2px]">

            {/* Top Bar */}
            <div className="flex w-full items-center justify-between border-b bg-background px-4 py-3">
                <div><p className="text-sm font-semibold">Draw a message</p><p className="text-xs text-muted-foreground">Pick a color and sketch something</p></div>
                <Button variant="ghost" size="icon" onClick={() => showCanvas(false)} aria-label="Close drawing canvas">
                    <X size={18} />
                </Button>
            </div>

            {/* Toolbar */}
            <div className="flex w-full flex-wrap items-center justify-center gap-3 border-b bg-background px-3 py-3 shadow-sm sm:gap-4">

                {/* Color Picker Button */}
                <div className="relative" ref={colorPickerRef}>
                    <Button
                        variant="outline"
                        onClick={() => setShowPicker(!showPicker)}
                        className="flex gap-2"
                    >
                        <Palette />
                        <div
                            className="h-5 w-5 rounded-full border border-border shadow-inner"
                            style={{ background: color }}
                        />
                    </Button>

                    {showPicker && (
                        <div className="absolute z-50 top-12 left-0">
                            <SketchPicker
                                color={color}
                                onChange={(c) => setColor(c.hex)}
                                disableAlpha
                            />
                        </div>
                    )}
                </div>

                {/* Eraser */}
                <Button
                    onClick={toggleEraser}
                    className={eraseMode ? "bg-red-500 text-white" : ""}
                    variant="outline"
                >
                    <Eraser />
                </Button>

                <Button onClick={() => canvasRef.current.undo()} variant="outline">
                    <Undo />
                </Button>

                <Button onClick={() => canvasRef.current.redo()} variant="outline">
                    <Redo />
                </Button>

                {/* Brush Size */}
                <div className="flex flex-col items-center">
                    <span className="text-xs font-semibold">Brush</span>
                    <input
                        type="range"
                        min={1}
                        max={50}
                        value={strokeWidth}
                        onChange={(e) => setStrokeWidth(Number(e.target.value))}
                    className="w-28 accent-primary sm:w-32"
                    />
                    <span className="text-xs">{strokeWidth}px</span>
                </div>
            </div>

            {/* Canvas */}
            <ReactSketchCanvas
                ref={canvasRef}
                style={{
                    width: "100vw",
                    height: "60vh",
                    maxHeight: "60vh",
                    background: "#fff",
                    borderLeft: "1px solid #e7e5ee",
                    borderRight: "1px solid #e7e5ee",
                }}
                strokeColor={color}
                strokeWidth={strokeWidth}
                eraserWidth={strokeWidth}
                eraseMode={eraseMode}
                onChange={handleCanvasChange}
            />

            {/* Send */}
            <Button
                className="h-12 w-full rounded-none text-sm font-semibold"
                onClick={handleSendDrawing}
                disabled={sending}
            >
                {sending ? "Sending…" : "Send Drawing"}
            </Button>
        </div>
    );
}

export default Canvas;
