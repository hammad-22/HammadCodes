// "What's This?" help for property sheets: the ? button in the title bar, F1 on
// a control, or a right click on one. Each shows a short yellow note.
import { h, clamp, isEditable } from './util.js';
import { openMenu } from './menu.js';

const CONTROLS = 'input, select, textarea, button, [role="listbox"], [role="list"], [role="tab"], canvas, .display-monitor';
/** Notes by label, without the colon or trailing dots. */
export const NOTES = {
  'Share this folder on the network': 'Lets the other computers of the workgroup open this folder. A hand under the folder shows that it is shared.',
  'Share name': 'The name others see. It does not have to be the name of the folder.',
  'Allow network users to change my files': 'Lets others change, add and delete files in this folder. Without it they can only open and copy them.',
  'Use game controllers': 'Lets a game controller press the keys that games and menus listen to. Turn it off if another program uses the controller.',
  'Installed game controllers': 'Shows the controllers your browser has found. A controller shows up once you press a button on it.',
  'Add': 'Starts the Add Hardware Wizard, which waits for a new controller.',
  'How far a stick has to lean': 'Sets how far you have to push a stick before it counts. Move it to the right if a stick that nobody touches moves things.',
  'When starting, go directly to my Inbox': 'Skips the first page of Outlook Express and shows your messages.',
  'Mark message read after displaying it': 'Shows a message in regular letters once it has been in the preview pane for a while.',
  'Seconds to wait': 'Says how long a message has to be shown before it counts as read, from 0 to 60 seconds.',
  'Include message in reply': 'Puts the words you are answering under your reply, with a mark in front of each line.',
  'Underline spelling mistakes while I write': 'Lets your browser mark words it does not know in a message you are writing.',
  'Add signature to all outgoing messages': 'Puts your signature at the end of each new message.',
  'Also add it to Replies and Forwards': 'Puts your signature in answers and forwarded messages too.',
  'Signature text': 'The lines to put at the end of a message, such as your name and web site.',
  OK: 'Closes this window and saves any changes you made.',
  Cancel: 'Closes this window without saving the changes you made since you last clicked Apply.',
  Apply: 'Saves your changes and keeps this window open.',
  Close: 'Closes this window.',
  Themes: 'Changes the background, colors, screen saver and pointers together.',
  Theme: 'Lists the themes on this computer. Pick one to see a sample of it below.',
  'Save As': 'Saves the look you have now as a theme with a name of your own.',
  Delete: 'Removes the selected item. Only a theme or a file extension that you added yourself can be removed.',
  Background: 'Lists the pictures you can use as a background. Click one to see it on the small monitor.',
  Browse: 'Looks for another file on your computer. The file stays in this browser.',
  Position: 'Says how the picture fills the desktop. Center keeps its size, Tile repeats it, and the others make it fit your screen.',
  Color: 'Picks the color that shows where the picture does not cover the desktop.',
  'Screen saver': 'Lists the screen savers. One starts when nobody has used the mouse or keyboard for a while.',
  Settings: 'Shows the options of the screen saver you picked.',
  Preview: 'Shows the screen saver on the whole screen now. Move the mouse or press a key to stop it.',
  'On resume, display Welcome screen': 'Goes to the Welcome screen when the screen saver stops. Your programs stay open.',
  Wait: 'Says how many minutes must pass without any input before the screen saver starts.',
  'Windows and buttons': 'Switches between the Windows XP look and the square look of earlier versions.',
  'Color scheme': 'Changes the colors of windows, menus and the taskbar.',
  'Font size': 'Changes the size of the text in Windows.',
  'Test the left speaker': 'Plays two notes from the left speaker only.',
  'Test the right speaker': 'Plays two notes from the right speaker only.',
  'Default device': 'Chooses the device this page uses. Your computer and other pages keep their own choice.',
  'Playback volume': 'Opens Volume Control.',
  Devices: 'Lists the sound devices and cameras your browser tells this page about.',
  'Find Devices': 'Asks your browser for the microphone, so that it lists your devices by name. Nothing is recorded.',
  'Speech Properties': 'Chooses the voice that Narrator uses, and its speed.',
  'Test Microphone': 'Shows how loudly the microphone hears you.',
  'Troubleshoot sound': 'Opens Help on sound and music.',
  'Open Device Manager': 'Shows the devices of your computer that the browser tells this page about.',
  'Voice selection': 'Chooses the voice that reads aloud.',
  'Text for the preview': 'The sentence that Preview Voice reads.',
  'Preview Voice': 'Reads the sentence with this voice and speed.',
  'Voice speed': 'Sets how quickly the voice reads.',
  'Speaker Volume': 'Opens Volume Control, where Balance makes one side louder than the other.',
  'Troubleshoot': 'Opens Help on how to change the way Windows looks.',
  'Advanced': 'Shows more choices: desktop icons, the taskbar, and Reset Windows.',
  'Next Picture': 'Shows the next picture of the folder in the little monitor.',
  'Change the desktop picture by itself': 'Turns the slide show on the desktop on or off.',
  'Pictures from': 'The folder whose pictures are shown. Folders inside it count too.',
  'Change every': 'How long each picture stays on the desktop.',
  'Mix up the order': 'Shows the pictures in no particular order.',
  'Colors on this screen': 'Shows Windows in fewer colors, the way older screens did.',
  'Screen resolution': 'The size of the browser window. Windows here follows it, so it cannot be changed from this page.',
  'Arrange icons automatically': 'Lines the desktop icons up in columns and closes gaps between them.',
  'Align icons to a grid': 'Keeps desktop icons evenly spaced when you move them.',
  'Group similar buttons when the taskbar is full': 'Puts the windows of one program under a single taskbar button when space runs out.',
  'Reset Windows': 'Puts settings and files back to how they were on your first visit. Windows asks before it does this.',
  'Enable window animation': 'Shows a title bar flying between a window and its taskbar button when you minimize or restore it.',
  'Show Windows version on desktop': 'Writes the version of Windows in the lower right corner of the desktop.',
  'Enable balloon tips': 'Lets Windows and its programs show messages in balloons beside the clock.',
  'Menu speed': 'Sets how long the mouse waits on a menu item before its submenu opens.',
  'Activation follows mouse': 'Makes a window active when the mouse rests on it, without a click.',
  'Autoraise when activating': 'Brings the window to the front too. Without this, it can be typed into while other windows still cover it.',
  'Activation delay': 'Sets how long the mouse must rest on a window before it becomes active.',
  Arrow: 'Marks every shortcut with a small arrow in a box.',
  'Light arrow': 'Marks every shortcut with a fainter arrow.',
  None: 'Puts no mark on shortcuts.',
  'Prefix "Shortcut to" on new shortcuts': 'Starts the name of a new shortcut with the words "Shortcut to".',
  'Thumbnail size': 'Sets how large pictures are in the Thumbnails view of a folder.',
  'Group windows when the taskbar is full': 'Puts the windows of a program on one taskbar button only when there is no more room.',
  'Group any program with at least 2 windows': 'Puts the windows of a program on one taskbar button as soon as it has two.',
  'Group any program with at least 3 windows': 'Puts the windows of a program on one taskbar button as soon as it has three.',
  'Show a picture of the window': 'Shows what is in a window while you switch between windows with the keyboard.',
  'Show Desktop Manager on the taskbar': 'Turns on four desktops, with a button for each beside the clock. Turning it off puts every window back on one desktop.',
  'Show the windows of every desktop on the taskbar': 'Lists all open windows on the taskbar and in Alt+Tab. Choosing one goes to its desktop.',
  'Use animations': 'Slides the windows in when you change desktops.',
  'Desktop 1': 'Chooses the background of this desktop.', 'Desktop 2': 'Chooses the background of this desktop.', 'Desktop 3': 'Chooses the background of this desktop.', 'Desktop 4': 'Chooses the background of this desktop.',
  'Lock the taskbar': 'Keeps the taskbar as it is, so that it cannot be moved or resized by accident.',
  'Auto-hide the taskbar': 'Hides the taskbar until you point to the edge of the screen where it lives.',
  'Group similar taskbar buttons': 'Puts the windows of one program under a single taskbar button when space runs out.',
  'Show Quick Launch': 'Shows small icons beside the Start button that open a program with one click.',
  'Show the clock': 'Shows the time at the end of the taskbar. Point to it to see the date.',
  'Hide inactive icons': 'Keeps icons you rarely need out of the notification area. Click the arrow to see them.',
  Customize: 'Lets you choose which icons always show in the notification area and which stay hidden.',
  'Device Manager': 'Lists the devices your browser can see, such as the screen, the mouse and the graphics card.',
  'Start menu': 'Uses the Start menu of Windows XP, with two columns.',
  'Classic Start menu': 'Uses the Start menu of earlier versions of Windows, with one column.',
  'Keep the taskbar on top of other windows': 'Keeps the taskbar in view. Clear it to let windows cover the taskbar. Ctrl+Esc shows it again.',
  Scheme: 'Changes the look of all pointers at once.',
  'Switch primary and secondary buttons': 'Makes the right button the one that selects and drags, and the left button the one that opens shortcut menus. For the left hand.',
  'Time zone for the clock': 'Chooses the time zone of the clock in the taskbar. You can also click the map.',
  'Automatically adjust clock for daylight saving changes': 'Moves the clock when daylight saving time starts and ends in this zone. Clear it to stay on standard time all year.',
  Update: 'Shows how the copy and the original differ, and brings the older one up to date.',
  'Use this folder type as a template': 'Decides how the folder first shows its files, and which tasks it offers at the left.',
  'Also apply this template to all subfolders': 'Makes every folder inside this one the same kind, new ones too.',
  'Choose Picture': 'Puts a picture of yours on the folder. You see it in Thumbnails view.',
  'Restore Default': 'Takes your picture off, so the folder shows a few of the pictures inside it again.',
  Title: 'The title of the file. It can be longer and clearer than its name.',
  Subject: 'What the file is about.',
  Author: 'Who made the file.',
  Category: 'A group this file belongs to, such as Letters or Plans.',
  Keywords: 'Words that help you find this file. Search looks here too.',
  Comments: 'Anything else you want to note about this file. It shows when you point at the file.',
  'Advanced >>': 'Shows the summary as a list of properties, with what Windows can read from the file itself.',
  '<< Simple': 'Shows only the boxes you can fill in.',
  'Split from Original': 'Makes the copy a file of its own. Later changes to the original no longer reach it.',
  'Find Original': 'Opens the folder that holds the file this copy was made from.',
  'Update Now': 'Compares the clock of your computer with the server this page came from.',
  'Double-click speed': 'Sets how quickly you have to click twice for it to count as a double-click.',
  'Test folder': 'Double-click the folder to try the speed. It opens or closes when the two clicks were quick enough.',
  'Turn on ClickLock': 'Lets you select or drag without holding the mouse button down. Hold the button for a moment, let go, and click again when you are done.',
  'Hold time': 'Sets how long you hold the button before ClickLock takes over.',
  'The following number of lines at a time': 'Sets how far each notch of the wheel scrolls.',
  'Lines for each notch': 'Type how many lines each notch of the wheel scrolls.',
  'One screen at a time': 'Each notch of the wheel scrolls a whole window.',
  'Check after I log on, and tell me before anything is installed': 'A while after you log on, Windows asks this site for its version number and shows a message if there is a newer copy.',
  'Turn off Automatic Updates': 'Windows never checks by itself. Windows Update in the Start menu still can.',
  'Windows Update': 'Opens the window that checks for a newer copy of this site.',
  'Turn off System Restore': 'Stops Windows from keeping restore points, and deletes the ones it has.',
  'Restore points to keep': 'Sets how many restore points Windows keeps before the oldest is deleted.',
  'Performance settings': 'Opens a list of the visual effects, so you can turn them on or off.',
  'User profile settings': 'Opens User Accounts.',
  'Startup settings': 'Opens the Boot page of the System Configuration Utility.',
  'Error Reporting': 'Chooses what Windows shows when a program fails.',
  'Environment Variables': 'Shows the variables that the Command Prompt uses, and lets you add your own.',
  Month: 'Picks the month the calendar shows.',
  Year: 'Picks the year the calendar shows.',
  'Change computer name': 'Lets you give this computer another name, or join another workgroup.',
  'Computer description': 'Shows beside the name of this computer in the workgroup.',
  'Network ID': 'Opens the Network Setup Wizard, which names this computer and its workgroup.',
  Pointers: 'Shows the pointers in use. Click one to change it.',
  'Save As pointer scheme': 'Keeps the pointers you see now as a scheme with a name of your own.',
  'Delete pointer scheme': 'Removes a scheme that you saved. The ones that come with Windows stay.',
  'Use Default pointer': 'Puts the pointer you clicked back to the one in the scheme.',
  'Browse for a pointer': 'Chooses another picture for the pointer you clicked, or a file of your own.',
  'Enable pointer shadow': 'Draws a soft shadow under the pointer.',
  'Trail length': 'Sets how many copies follow the pointer.',
  'Hide pointer while typing': 'Takes the pointer away while you type. It comes back when you move the mouse.',
  'Show location of pointer when I press the CTRL key': 'Draws rings around the pointer when you press Ctrl and let it go.',
  'Display pointer trails': 'Leaves a short trail behind the pointer, so that it is easier to follow.',
  'Device volume': 'Makes every sound in Windows louder or softer.',
  Mute: 'Turns off every sound in Windows.',
  'Place volume icon in the taskbar': 'Shows the speaker beside the clock.',
  'Volume of each program': 'Opens Volume Control, with a slider for each kind of sound.',
  'Save this sound scheme as': 'Saves the sounds of all events as a scheme with a name.',
  'Delete this sound scheme': 'Deletes the scheme you made. The sounds in use stay.',
  'Sound scheme': 'Changes the sounds of all events at once.',
  'Program events': 'Lists what can make a sound. An event with a speaker beside it has one.',
  'Sound for the selected event': 'Picks which sound plays for the selected event, or none.',
  'Play the selected sound': 'Plays the sound of the selected event.',
  'Previous month': 'Shows the month before this one.',
  'Next month': 'Shows the month after this one.',
  Today: 'Goes back to the current month.',
  'Show the taskbar clock in this time zone': 'Changes the zone of the clock in the taskbar. The clock of your computer does not change.',
  'Normal Startup - load all services and startup items': 'Starts Windows with everything turned on.',
  'Diagnostic Startup - load only what Windows cannot do without': 'Starts Windows without services or startup items, to find out if one of them causes a problem.',
  'Selective Startup': 'Lets you choose what starts with Windows.',
  'Load System Services': 'Starts the services on the Services tab.',
  'Load Startup Items': 'Opens the programs and documents on the Startup tab when you sign in.',
  'Launch System Restore': 'Opens System Restore, which can put your computer back to an earlier time.',
  'Safe boot': 'Starts Windows in Safe Mode every time.',
  'No GUI boot': 'Leaves out the starting screen with the moving bar.',
  'System services': 'Lists the services. Clear a tick to keep one from starting with Windows.',
  'Startup items': 'Lists what opens when you sign in. Clear a tick to keep one from opening.',
  'Enable All': 'Ticks everything in the list.',
  'Disable All': 'Clears every tick in the list.',
  New: 'Adds a file extension that Windows does not know, and the program that opens it.',
  'Registered file types': 'Lists the kinds of files Windows knows. Pick one to see which program opens it.',
  Change: 'Lets you pick another program that can open files of this kind.',
  Restore: 'Goes back to the program this computer came with for this kind of file.',
  'Restore previous folder windows at logon': 'Remembers which folders are open when you log off or turn off, and opens them again when you log on.',
  'Enable hibernation': 'Adds Hibernate to Turn Off Computer. Hold Shift there and Stand By turns into it.',
  'Hibernate now': 'Notes your open programs, closes them and turns Windows off. They open again the next time you log on.',
  'Show common tasks in folders': 'Shows a list of things to do beside the files in a folder.',
  'Use Windows classic folders': 'Shows only the files in a folder, without the list of tasks.',
  'Single-click to open an item (point to select)': 'Opens files and folders with one click, like links on a web page.',
  'Underline icon titles all the time': 'Draws a line under every name, like links on a web page.',
  'Underline icon titles only when I point at them': 'Draws a line under a name only while the mouse is on it.',
  'Open each folder in the same window': 'Shows a folder in the window it was opened from.',
  'Open each folder in its own window': 'Opens a new window for every folder.',
  'Display the full path in the address bar': 'Shows where a folder is, such as C:\\Pictures, instead of only its name.',
  'Display the full path in the title bar': 'Shows where a folder is at the top of its window.',
  'Hide extensions for known file types': 'Leaves out endings such as .txt when Windows knows the kind of file.',
  'Show pop-up description for folder and desktop items': 'Shows a yellow note when the mouse rests on an item.',
  'Apply to All Folders': 'Gives every folder the view of the folder you came from.',
  'Reset All Folders': 'Puts every folder back to the view it came with.',
  'Remember each folder\'s view settings': 'Each folder keeps its own view and order. Otherwise, all folders share one.',
  Zones: 'Lists the zones. Each site belongs to one of them.',
  Sites: 'Shows the sites in this zone, and lets you add or remove them.',
  'Security level for this zone': 'Sets how much the pages of this zone may do.',
  'Default Level': 'Puts this zone back to the level it came with.',
  'Block pop-ups': 'Keeps sites from opening new windows.',
  'Use AutoComplete for Web addresses': 'Lists matching addresses while you type in the Address bar.',
  'HTML editor': 'Chooses the program that opens when you edit a web page or look at its source.',
  'Reset Web Settings': 'Puts the settings of Internet Explorer back to how they came.',
  Colors: 'Chooses the colors of web pages on this computer that do not have their own.',
  Fonts: 'Chooses the fonts of web pages on this computer that do not have their own.',
  Accessibility: 'Opens Accessibility Options.',
  'Restore Defaults': 'Puts everything on this page back to how Windows came.',
  'Double-click to open an item (single-click to select)': 'Opens files and folders with two clicks. One click only selects them.',
  'Do not show hidden files and folders': 'Leaves hidden files out of every folder.',
  'Show hidden files and folders': 'Shows hidden files as faded icons.',
  'Effects': 'Opens the choices for menus, shadows and dragging windows.',
  'Customize Desktop': 'Chooses which icons are on the desktop, and tidies up the ones that are not used.',
  'Use StickyKeys': 'Holds Shift, Ctrl or Alt for the next key or click. Press the key twice to lock it, and once more to let it go.',
  'Settings for StickyKeys': 'Opens the choices for StickyKeys, such as its shortcut and sounds.',
  'Use MouseKeys': 'Moves the pointer with the number pad. The real pointer comes back when you move the mouse.',
  'Settings for MouseKeys': 'Opens the choices for MouseKeys, such as its speed.',
  'Use FilterKeys': 'Passes over a key that is held down, or pressed again too soon.',
  'Settings for FilterKeys': 'Opens the choices for FilterKeys, such as how long to wait.',
  'Use ToggleKeys': 'Plays a high tone when Caps Lock turns on and a low one when it turns off.',
  'Open the keyboard': 'Opens a keyboard on the screen that you can type on with the mouse.',
  'Use SoundSentry': 'Flashes the title bar whenever Windows plays a sound.',
  'Use High Contrast': 'Shows Windows in a few strong colors, which are easier to read.',
  'Scroll bars and window borders': 'Makes scroll bars and the edges of windows wider, so they are easier to see and to take hold of.',
  'Turn off after the computer is idle for': 'Turns the keyboard helpers and High Contrast off when nobody has used the computer for a while.',
  'Minutes idle before the reset': 'Sets how long the computer waits before it turns them off.',
  'Start the wizard': 'Opens the Accessibility Wizard, which asks what you need and sets these options for you.',
  'Do not move files to the Recycle Bin. Remove files immediately when deleted': 'Deletes files for good. They cannot be restored.',
  'Display delete confirmation dialog': 'Asks you before a file goes to the Recycle Bin.',
  Region: 'Picks the country or region whose way of writing numbers, dates and times Windows follows.',
  Clock: 'Says whether the time counts to 12 twice a day or to 24 once.',
  'Customize formats': 'Opens a window where you choose the separators, and the patterns for the time and the dates, yourself.',
  'First day of week': 'Sets the day that calendars begin with.',
  Power: 'Opens Power Options, where you choose when the monitor turns off.',
  'Power schemes': 'Changes both times below at once.',
  'Turn off monitor': 'Says how long Windows waits without any input before the screen on this page goes black. Any key brings it back.',
  'System standby': 'Says how long Windows waits without any input before it stands by. You sign in again to come back, and your programs stay open.',
  'Display Welcome screen when computer resumes from standby': 'You click your name to come back from standby. Without it, your programs are there at once.',
  'Activate low battery alarm when power level reaches': 'Lets Windows warn you once when the battery gets this low.',
  'Activate critical battery alarm when power level reaches': 'Lets Windows warn you once more when the battery is nearly empty.',
  'Low battery alarm level': 'Drag to choose how low the battery must be.',
  'Critical battery alarm level': 'Drag to choose how low the battery must be.',
  'Sound alarm': 'Plays a sound with the alarm.',
  'Display message': 'Shows the alarm in a balloon beside the clock.',
  Then: 'Says what Windows does once the alarm goes off. This acts on this desktop only, never on your real computer.',
  'Always show icon on the taskbar': 'Keeps the power icon beside the clock, even while the computer is plugged in.',
  'Open Narrator': 'Reads what you are using aloud, with a voice that is on your own computer.',
  'Open Magnifier': 'Shows the part of the screen you are using, enlarged, in a strip along the top.',
  Address: 'Type the address of the page that opens when you click Home.',
  'Use Current': 'Makes the page that is open in Internet Explorer your home page.',
  'Use Default': 'Goes back to the home page this computer came with.',
  'Use Blank': 'Starts Internet Explorer with an empty page.',
  'Days to keep pages in history': 'Says how long the History bar remembers a page. With 0, it forgets pages at the end of the day.',
  'Clear History': 'Empties the History bar. Windows asks before it does this.',
  'Offer a new tab above sites shown in this window': 'Shows a yellow bar above a page with a link that opens it in a real tab.',
  'Show Go button in Address bar': 'Shows a button beside the address that opens it, the same as pressing Enter.',
  'Play a sound when a page opens': 'Plays the navigation click each time you open a page.',
  'Turn off animations': 'Stops windows and menus from moving, sliding or fading.',
};
const clean = (s = '') => s.replace(/\s+/g, ' ').trim().replace(/(\.\.\.|:)$/, '');
export function nameOf(el) { return clean(el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.textContent); }
export function noteFor(el) {
  if (el?.getAttribute('role') === 'tab') return `Shows the ${nameOf(el)} page of this window.`;
  if (el?.dataset.note === 'applet' || el?.querySelector?.('[data-note="applet"]')) return 'Clear this to leave the icon out of Control Panel. The program itself stays.';
  if (el?.closest('.joy-map')) return 'Chooses the key that this button on the controller presses.';
  const name = el && nameOf(el);
  return Object.hasOwn(NOTES, name || '') ? NOTES[name] : 'No Help topic is associated with this item.';
}

let note = null, asking = null;
function hide() { note?.el.remove(); note?.off.abort(); note = null; }
function show(text, x, y) {
  hide();
  const el = h('div', { class: 'tooltip whats-this', role: 'status' }), off = new AbortController(), signal = off.signal;
  document.body.append(el); el.textContent = text;
  el.style.left = `${clamp(x, 2, Math.max(2, innerWidth - el.offsetWidth - 2))}px`; el.style.top = `${clamp(y, 2, innerHeight - el.offsetHeight - 2)}px`;
  note = { el, off };
  for (const t of ['pointerdown', 'wheel', 'resize', 'blur']) addEventListener(t, hide, { capture: true, signal });
  addEventListener('keydown', (e) => { if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } hide(); }, { capture: true, signal });
}
const controlAt = (win, target) => { const el = target.closest?.(CONTROLS) || target.closest?.('label')?.control; return el && win.body.contains(el) ? el : null; };

/** Shows the note of the control that has the keyboard. */
export function noteForFocus(win) {
  const at = document.activeElement, el = at && win.body.contains(at) ? controlAt(win, at) : null, r = (el || win.titlebar).getBoundingClientRect();
  show(noteFor(el), r.left + 8, r.bottom + 4);
}

/** Pointer becomes an arrow with a question mark; the next click explains instead of acting. */
function ask(win) {
  asking?.abort();
  const off = asking = new AbortController(), signal = off.signal, stop = () => { off.abort(); if (asking === off) asking = null; document.body.classList.remove('asking'); };
  document.body.classList.add('asking');
  win.on('close', stop);
  const eat = (e) => { e.preventDefault(); e.stopPropagation(); };
  addEventListener('pointerdown', (e) => {
    eat(e);
    const inside = win.el.contains(e.target), helpButton = e.target.closest?.('.title-help');
    if (inside && !helpButton) show(noteFor(controlAt(win, e.target)), e.clientX + 2, e.clientY + 12);
    // The press that asked must not also reach the control as a click.
    for (const t of ['mousedown', 'mouseup', 'click']) addEventListener(t, eat, { capture: true, signal });
    document.body.classList.remove('asking'); addEventListener('pointerup', () => setTimeout(stop, 60), { capture: true, once: true, signal }); setTimeout(stop, 1500);
  }, { capture: true, once: true, signal });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { eat(e); stop(); } else if (e.key === 'F1') stop(); }, { capture: true, signal });
}

/** Adds the ? button and the menu to a property sheet. */
export function whatsThis(win) {
  const b = h('button', { type: 'button', class: 'title-btn title-help', 'aria-label': 'What’s This?', title: 'Help', onclick: (e) => { e.stopPropagation(); if (e.detail === 0) noteForFocus(win); else ask(win); } }, h('span', { class: 'glyph', 'aria-hidden': 'true' }, '?'));
  win.titlebar.querySelector('.title-close').before(b);
  win.sheet = true;
  win.scope.add(hide);
  win.scope.on(win.body, 'contextmenu', (e) => {
    const el = controlAt(win, e.target); if (!el || isEditable(el)) return;
    e.preventDefault(); e.stopPropagation(); const r = el.getBoundingClientRect(), x = e.clientX || r.left + 8, y = e.clientY || r.bottom;
    openMenu([{ label: '&What’s This?', action: () => show(noteFor(el), x, y) }], { x, y }, { label: 'Help' });
  });
}
