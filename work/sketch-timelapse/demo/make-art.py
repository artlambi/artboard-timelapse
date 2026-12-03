from pathlib import Path
parts=[
'''<rect width="960" height="540" fill="#F5F0E6"/><rect x="28" y="28" width="904" height="484" rx="200" fill="#B9B6D7"/>''',
'''<circle cx="660" cy="150" r="66" fill="#F3CE75"/><path d="M28 332 Q190 206 380 326 Q606 187 932 305 L932 512H28Z" fill="#7E839D"/>''',
'''<path d="M28 381 Q211 274 429 365 Q713 289 932 393 V512H28Z" fill="#CC8E85"/><path d="M28 460 Q233 334 456 428 Q682 341 932 447V512H28Z" fill="#3F6663"/><path d="M516 331 Q449 362 531 397 Q610 433 435 512H603 Q733 426 601 393 Q508 368 547 331Z" fill="#EEDBC1"/>''',
'''<path d="M607 337V224 a89 89 0 0 1 178 0V337H734V230 a38 38 0 0 0  -76 0V337Z" fill="#B35443"/><path d="M607 224 a89 89 0 0 1 178 0L769 218 a73 73 0 0 0  -146 0V337H607Z" fill="#DF9679"/><path d="M734 337V230 a38 38 0 0 0 -76 0H674 a24 24 0 0 1 48 0V337Z" fill="#793E39"/><path d="M785 337L841 370H731L658 337Z" fill="#915D60"/>''',
'''<path d="M183 415Q151 263 203 154Q258 260 226 414Z" fill="#354E66"/><path d="M202 410V229" fill="none" stroke="#9CA8B4" stroke-width="3"/><path d="M201 333L175 295M202 300L226 261M201 372L226 341" fill="none" stroke="#9CA8B4" stroke-width="3"/><path d="M830 405Q799 299 836 235Q873 323 857 417Z" fill="#315A57"/>''',
'''<path d="M315 512Q286 433 320 347M295 450Q233 447 230 410Q278 397 305 450M301 419Q354 403 365 368Q318 359 301 419" fill="#D0B75F" stroke="#D0B75F" stroke-width="6"/><g fill="#D46B4C"><ellipse cx="320" cy="310" rx="20" ry="42"/><ellipse cx="320" cy="310" rx="20" ry="42" transform="rotate(60 320 310)"/><ellipse cx="320" cy="310" rx="20" ry="42" transform="rotate(120 320 310)"/></g><circle cx="320" cy="310" r="17" fill="#6E443F"/><circle cx="315" cy="305" r="4" fill="#F1CD7D"/>''',
'''<path d="M103 512Q113 454 88 414M108 477Q62 462 67 431Q103 441 108 477M109 484Q151 451 158 479Q149 506 103 512" fill="#93A391"/><path d="M765 512Q741 453 766 411M752 480Q708 471 704 440Q749 442 752 480M752 472Q799 449 803 421Q767 424 752 472" fill="#E1B05D"/><path d="M869 512Q875 470 895 447M877 488Q842 482 842 459Q871 466 877 488" fill="none" stroke="#ABBAA4" stroke-width="7" stroke-linecap="round"/>''',
'''<g fill="none" stroke="#F5F0E6" stroke-width="3" stroke-linecap="round"><path d="M423 152Q432 143 442 152Q452 142 462 152M485 184Q492 178 499 184Q506 177 513 184"/></g><g fill="#EEDBC1"><ellipse cx="418" cy="440" rx="14" ry="5"/><ellipse cx="395" cy="449" rx="9" ry="4"/><ellipse cx="605" cy="374" rx="9" ry="3"/></g><g fill="#F3CE75"><circle cx="388" cy="488" r="4"/><circle cx="398" cy="479" r="3"/><circle cx="665" cy="465" r="4"/></g>'''
]
for n in range(1,len(parts)+1):
 svg='<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">'+''.join(parts[:n])+'</svg>'
 Path(f'demo/stage-{n}.svg').write_text(svg)
