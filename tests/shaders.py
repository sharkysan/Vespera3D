"""Optional Linux smoke test for the viewer's two GLSL ES 3.0 shaders.

Run with python3 tests/shaders.py on a machine with Mesa EGL and GLESv2.
Use the surfaceless platform so no display server is needed.
"""
import ctypes as ct
from pathlib import Path
import os
import re

os.environ.setdefault("EGL_PLATFORM", "surfaceless")
egl, gl = ct.CDLL("libEGL.so.1"), ct.CDLL("libGLESv2.so.2")
ptr, num, chars = ct.c_void_p, ct.c_int, ct.c_char_p

def bind(lib, name, result, *args):
    fn = getattr(lib, name)
    fn.restype, fn.argtypes = result, args
    return fn

def check(wardrobe=False, draw=None):
    display = bind(egl, "eglGetDisplay", ptr, ptr)(None)
    assert bind(egl, "eglInitialize", num, ptr, ptr, ptr)(display, None, None)
    config, count = ptr(), num()
    # Pbuffer surface and the OpenGL ES 3 renderable bit.
    attrs = (num * 5)(0x3033, 1, 0x3040, 0x40, 0x3038)
    choose = bind(egl, "eglChooseConfig", num, ptr, ptr, ptr, num, ptr)
    assert choose(display, attrs, ct.byref(config), 1, ct.byref(count)) and count.value
    context = bind(egl, "eglCreateContext", ptr, ptr, ptr, ptr, ptr)(
        display, config, None, (num * 3)(0x3098, 3, 0x3038))
    assert context and bind(egl, "eglMakeCurrent", num, ptr, ptr, ptr, ptr)(
        display, None, None, context)
    source = (Path(__file__).resolve().parents[1] / "src/gl.js").read_text()
    if wardrobe:
        gpu=(Path(__file__).resolve().parents[1] / "wardrobe/gpu.js").read_text()
        stages=re.findall(r"`(precision highp float;[^`]+)`",gpu)
        assert len(stages)==2
        source="const vs=`"+stages[0]+"`;const fs=`"+stages[1]+"`"
    program = bind(gl, "glCreateProgram", num)()
    def verify(obj, stage, flag):
        status = num()
        bind(gl, "glGet" + stage + "iv", None, num, num, ptr)(obj, flag, ct.byref(status))
        if not status.value:
            log = ct.create_string_buffer(8192)
            bind(gl, "glGet" + stage + "InfoLog", None, num, num, ptr, ptr)(obj, len(log), None, log)
            raise RuntimeError(log.value.decode())
    for var, kind in [("vs", 0x8B31), ("fs", 0x8B30)]:
        code = re.search(r"const " + var + r"\s*=\s*`([^`]+)`", source).group(1)
        text = chars(("#version 300 es\n" + code).encode())
        shader = bind(gl, "glCreateShader", num, num)(kind)
        bind(gl, "glShaderSource", None, num, num, ptr, ptr)(shader, 1, ct.byref(text), None)
        gl.glCompileShader(shader)
        verify(shader, "Shader", 0x8B81)
        gl.glAttachShader(program, shader)
        gl.glDeleteShader(shader)
    gl.glLinkProgram(program)
    verify(program, "Program", 0x8B82)
    print("Studio shaders compiled and linked.", bind(gl, "glGetString", chars, num)(0x1F02).decode())
    if draw: draw(program)
    gl.glDeleteProgram(program)
    bind(egl, "eglTerminate", num, ptr)(display)

if __name__ == "__main__":
    check()
    check(True)
