// Windows Update for a web page: is there a newer copy of this site than the one that is open?
import { VERSION } from './version.js';
import { settings } from './settings.js';

export { VERSION };
const FILE = 'js/core/version.js';
export const readVersion = (text) => /VERSION = '([0-9a-f]{12})'/.exec(text)?.[1] || null;
/** Resolves to { state: 'current' | 'new' | 'local' | 'failed', version }. Only this site is asked, and only for one small file. */
export async function check({ protocol = location.protocol, get = fetch, wait = 12_000 } = {}) {
  if (protocol === 'file:') return { state: 'local' };
  try {
    const r = await get(FILE, { cache: 'no-store', signal: AbortSignal.timeout(wait) }), version = r.ok ? readVersion(await r.text()) : null;
    settings.set('updateChecked', Date.now());
    return version ? { state: version === VERSION ? 'current' : 'new', version } : { state: 'failed' };
  } catch { return { state: 'failed' }; }
}

/** What was added, newest first. */
export const HISTORY = [
  ['2026-12-29', 'The web as it was', 'Internet Explorer shows almost any site as it looked between 1999 and 2007: choose View, Year of the Web. Sites that only work in a tab of their own open there at once.'],
  ['2026-12-29', 'Loose Film', 'A game: a strip of film crawls round the darkroom and grows with every picture. Eight rooms, a door out of each, and scissors to stay away from. It is in Start, All Programs, Games.'],
  ['2026-12-29', 'File Signature Verification', 'Checks every file of this Windows against its fingerprint. Type sigverif in Run, or SFC /SCANNOW in the Command Prompt, which also fetches broken files again.'],
  ['2026-12-29', 'Accounts of your own', 'User Accounts can create accounts for other people, with a password, a hint, a picture and a type. Each has a desktop, files and settings of its own, and a name on the Welcome screen.'],
  ['2026-12-29', 'More stacks in Slide Stack', 'Turtle, Frame and Bridge are new. Choose one in the Stack menu.'],
  ['2026-12-29', 'IExpress', 'Packs files into one .exe that asks, shows a license, unpacks itself and runs one of them. It is in Start, All Programs, Accessories, System Tools.'],
  ['2026-12-29', 'Shared folders', 'Share a folder from its Properties and open it from another tab as \\\\COMPUTER\\Share. Computer Management shows who has what open. The Server service can stop it.'],
  ['2026-12-29', 'Workgroups', 'Open this Windows in two tabs and they see each other. The Network Setup Wizard names the computer and its workgroup, and NET SEND messages pop up in the other window.'],
  ['2026-12-29', 'Cheese Vault', 'A game: you are a mouse, and the crates are your walls. Push them around the cats until they turn into cheese. It is in Start, All Programs, Games.'],
  ['2026-12-29', 'Works Spreadsheet', 'Rows and columns that add up, with 72 functions, formats, sorting and charts. It opens .csv files from your own computer. It is in Start, All Programs, Accessories.'],
  ['2026-12-29', 'Game controllers and Add Hardware', 'Play every game with a game controller, test its buttons and change what they do. Add Hardware checks what is connected and sets up what is new.'],
  ['2026-12-29', 'Skimmer', 'A game in 3D: glide through a maze and catch the red flags before the rivals find the blue ones. It is in Start, All Programs, Games.'],
  ['2026-12-29', 'Print Wash', 'A game: lay pipes from the tap before the water comes, and send it as far as the level asks. It is in Start, All Programs, Games.'],
  ['2026-12-29', 'FrontPage Express', 'Make a web page by typing on it, with tables, pictures, links and marquees, and open it in Internet Explorer. It is in Start, All Programs, Accessories.'],
  ['2026-12-29', 'Error reporting', 'If a program fails, Windows says so in the XP way and keeps a report in Dr. Watson (drwtsn32). Nothing is sent. System Properties, Advanced has the settings.'],
  ['2026-12-29', 'Crop Marks', 'A new game: draw lines to shut bouncing dust in and uncover the picture under the paper. It is in Start, All Programs, Games.'],
  ['2026-12-29', 'Recovery Console', 'Press F8 while Windows starts and choose Recovery Console for a text screen that lists files, changes services and repairs how Windows starts.'],
  ['2026-12-29', 'MS-DOS Editor', 'Type edit in the Command Prompt for the blue text editor, with two windows, nine files and colors of your choice.'],
  ['2026-12-29', 'Group Policy', 'Run gpedit.msc to take things off the Start menu, keep programs from opening, or show a message before anyone logs on.'],
  ['2026-12-29', 'Slide Stack', 'A new game: take matching slides off a stack, two at a time. Four stacks and 9,999 numbered games, every one of which can be cleared. It is in Start, Games.'],
  ['2026-12-29', 'Accessibility Wizard', 'Answer a few questions to set up larger text, wider scroll bars, High Contrast in four schemes and help with the keyboard and mouse. It is in Accessories, Accessibility.'],
  ['2026-12-28', 'Folders of your own kind', 'Properties, Customize makes a folder a photo album or a music folder, and puts a picture on its thumbnail. Backup now keeps file summaries too.'],
  ['2026-12-28', 'File summaries', 'Properties has a Summary page for a title, an author and comments. Folders can show them in Details, with the size of pictures, and Search finds them.'],
  ['2026-12-28', 'Powder Run', 'Ski a free run, a slalom or a minute of freestyle. Mind the trees, and what comes rolling after two kilometers. It is in Start, Games.'],
  ['2026-12-28', 'Games in Messenger', 'Play Tic Tac Toe with Resume Helper in a conversation, or send it a file. My Network Places can now open folders on this computer too.'],
  ['2026-12-28', 'Briefcase', 'Right-click the desktop and choose New, Briefcase. Files you drag into it keep in step with their originals.'],
  ['2026-12-28', 'Tilt Tray', 'Roll a steel ball through a tray full of drain holes. There are 9,999 boards, in Start, Games.'],
  ['2026-12-28', 'Battery alarms', 'On a laptop, Power Options can warn you when the battery runs low, and stand by or hibernate then.'],
  ['2026-12-28', 'Pointers of your own', 'Mouse Properties can change each pointer, add a shadow, save schemes, and find the pointer when you press Ctrl.'],
  ['2026-12-28', 'Command Prompt Properties', 'Set the cursor, font, size and colors from the menu under its icon. F7 lists the commands you typed, and XCOPY, FC and DOSKEY are new.'],
  ['2026-12-28', 'Install New Font', 'Put font files from your computer in the Fonts folder, then write with them in WordPad, Notepad, Paint and Character Map.'],
  ['2026-12-28', 'Customize Regional Options', 'Choose your own separators, clock pattern and date patterns. The clock, folders and every program follow them.'],
  ['2026-12-28', 'Registry files', 'Registry Editor opens and saves .reg files on this computer, and remembers favorite keys.'],
  ['2026-12-28', 'Canister Lanes', 'Ten-pin bowling with film cans, for one, two, or against the computer. It is in Start, Games.'],
  ['2026-12-28', 'Bass, treble and copied tasks', 'Volume Control has Advanced Controls for the tone of every sound. Scheduled Tasks can be copied and sorted.'],
  ['2026-12-28', 'Disk Defragmenter report', 'The report has the figures Windows XP showed and the files in the most pieces, and can be printed or saved.'],
  ['2026-12-28', 'Right-click menus', 'Files and folders have Print, Edit, Explore, Search and Pin to Start menu where they had them in Windows XP. A copied file can be pasted as a shortcut.'],
  ['2026-12-28', 'Run remembers', 'Commands you ran are in a list in the Run window, which opens just above the Start button.'],
  ['2026-12-28', 'Media Center and Zune styles', 'Two later looks of XP, in blue, black and orange, with backgrounds of their own. They are in Display Properties.'],
  ['2026-12-28', 'Event Viewer', 'A Security log says who logged on and off. Events can be filtered, sorted and searched.'],
  ['2026-12-28', 'System Information', 'Its categories are a tree now, with services, variables and startup programs, and a Find bar.'],
  ['2026-12-28', 'File types of your own', 'Folder Options can add a file extension and choose what opens it, and so can the ASSOC command.'],
  ['2026-12-28', 'Set Program Access and Defaults', 'Choose which programs open web pages, pictures, text and sounds. Add or Remove Programs sorts by how often you use each one.'],
  ['2026-12-28', 'Taskbar settings', 'Pictures of the taskbar follow your choices, and windows can cover the taskbar if you like.'],
  ['2026-12-28', 'Whiteboard', 'Draw, type and point on pages that two tabs of this browser can share live.'],
  ['2026-12-27', 'Audio, Voice, Hardware and Speech', 'Sounds and Audio Devices can choose the speakers and the microphone and test them. Speech picks the voice that reads aloud.'],
  ['2026-12-27', 'A world map for time zones', 'Date and Time shows the zones on a map with day and night, can turn off daylight saving, and checks your clock against the server.'],
  ['2026-12-27', 'Left-handed mouse', 'Mouse Properties can switch the primary and secondary buttons. The desktop also shows sooner on a slow connection.'],
  ['2026-12-27', 'Analog Recorder', 'Records a record or tape, finds the songs, takes off clicks and hiss, and saves each one as a named track.'],
  ['2026-12-27', 'Remote Desktop Connection', 'Connect to WIN98 to see the Windows 98 edition of this site, with its own Start menu, Paint, Minesweeper and Snake.'],
  ['2026-12-27', 'Swatchbook', 'A new game: swap two swatches to line up three of a color. Network Connections and Scheduled Tasks have the standard buttons and an Address bar.'],
  ['2026-12-27', 'Scanner and Camera Wizard', 'Takes pictures with your own camera, or copies them from a phone. Search and Printers have the standard buttons and an Address bar.'],
  ['2026-12-27', 'Alarm Clock and CD Label Maker', 'Alarms, a timer and a stopwatch, and covers and disc labels to print. Sounds can test the left and right speaker.'],
  ['2026-12-27', 'Dancer and Wallpaper Changer', 'Somebody small who dances to Windows Media Player, and a slide show for the desktop. Display Properties has Color quality, and Task Manager has its Performance gauges.'],
  ['2026-12-27', 'Light Leak', 'A game: pull curtains across a darkroom until the print develops. Ten rooms, four kinds of light.'],
  ['2026-12-27', 'Windows Journal and Sticky Notes', 'Write with a pen, a finger or the mouse, highlight, rub out, and move ink around. From Windows XP Tablet PC Edition.'],
  ['2026-12-27', 'WordPad Options and more', 'Units, word wrap and toolbars in WordPad, recent files in WordPad and Paint, Favorites and History in Windows Explorer, and inserting and mixing in Sound Recorder.'],
  ['2026-12-27', 'Customize Toolbar', 'Choose the buttons of Windows Explorer and Internet Explorer. Folders can be favorites, and Movie Maker has a full set of player buttons.'],
  ['2026-12-27', 'Internet Explorer Search bar, Links and Full Screen', 'Find words on a page, print it, send its link, and see its properties.'],
  ['2026-12-27', 'Outlook Express folders, flags and signatures', 'Your own mail folders, message windows, .eml files, Options and Layout.'],
  ['2026-12-27', 'Radio Tuner and Now Playing tools', 'Stations that write their own songs, video settings, and a king who watches FreeCell.'],
  ['2026-12-27', 'Private Character Editor, ClipBook Viewer and compatibility settings', 'Draw characters of your own, look at the Clipboard, and run a program in 256 colors.'],
  ['2026-12-27', 'Windows Update, Shared Documents and taskbar toolbars', 'Checks for a newer copy of this site, and adds Links, Desktop and folder toolbars.'],
  ['2026-12-27', 'Movie Maker timeline and Edit Colors', 'Trim, split and combine clips. Mix any color in Paint.'],
  ['2026-12-27', 'Network Connections and WordPad pictures', 'Repair the connection, and put pictures in a document.'],
  ['2026-12-27', 'HyperTerminal', 'A terminal that calls a bulletin board inside this page.'],
  ['2026-12-27', 'Backup Utility', 'Saves chosen files and settings to a .bkf file and restores them.'],
  ['2026-12-27', 'On-Screen Keyboard and Address Book', 'Full keyboard layouts, typing by hovering, and contacts with groups.'],
  ['2026-12-26', 'Scheduled Tasks and Printer Queue', 'Tasks with daily to monthly schedules, and documents that wait for a printer.'],
  ['2026-12-26', 'StickyKeys, FilterKeys and MouseKeys', 'Easier typing and pointing.'],
  ['2026-12-26', 'Internet Explorer opens web pages from the disk', 'Shown in a closed frame with no access to the desktop.'],
  ['2026-12-25', 'Compressed Folders', 'Real .zip files, opened like folders.'],
  ['2026-12-25', 'Narrator and Magnifier', 'The screen read aloud and enlarged.'],
  ['2026-12-25', 'Windows Movie Maker', 'Pictures, titles, effects and music saved as a video.'],
  ['2026-12-25', 'Deep Orbit Pinball', 'A space table with missions, ranks and its own sounds.'],
];
