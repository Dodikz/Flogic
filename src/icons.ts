/* Ikon bahasa & OS dibundel lokal (devicon) agar aplikasi desktop bekerja offline. */
import pythonIcon from './assets/devicon/python.svg';
import javascriptIcon from './assets/devicon/javascript.svg';
import typescriptIcon from './assets/devicon/typescript.svg';
import javaIcon from './assets/devicon/java.svg';
import cplusplusIcon from './assets/devicon/cplusplus.svg';
import csharpIcon from './assets/devicon/csharp.svg';
import goIcon from './assets/devicon/go.svg';
import rustIcon from './assets/devicon/rust.svg';
import phpIcon from './assets/devicon/php.svg';
import rubyIcon from './assets/devicon/ruby.svg';
import swiftIcon from './assets/devicon/swift.svg';
import kotlinIcon from './assets/devicon/kotlin.svg';
import bashIcon from './assets/devicon/bash.svg';
import powershellIcon from './assets/devicon/powershell.svg';
import luaIcon from './assets/devicon/lua.svg';
import perlIcon from './assets/devicon/perl.svg';
import visualbasicIcon from './assets/devicon/visualbasic.svg';
import scalaIcon from './assets/devicon/scala.svg';
import matlabIcon from './assets/devicon/matlab.svg';
import groovyIcon from './assets/devicon/groovy.svg';
import nimIcon from './assets/devicon/nim.svg';
import windows11Icon from './assets/devicon/windows11.svg';
import appleIcon from './assets/devicon/apple.svg';
import linuxIcon from './assets/devicon/linux.svg';
import androidIcon from './assets/devicon/android.svg';

export const CODE_LANG_ICONS: Record<string, string> = {
  'Python': pythonIcon,
  'JavaScript': javascriptIcon,
  'TypeScript': typescriptIcon,
  'Java': javaIcon,
  'C++': cplusplusIcon,
  'C#': csharpIcon,
  'Go': goIcon,
  'Rust': rustIcon,
  'PHP': phpIcon,
  'Ruby': rubyIcon,
  'Swift': swiftIcon,
  'Kotlin': kotlinIcon,
  'Bash': bashIcon,
  'PowerShell': powershellIcon,
  'Lua': luaIcon,
  'Perl': perlIcon,
  'Visual Basic .NET': visualbasicIcon,
  'Scala': scalaIcon,
  'MATLAB': matlabIcon,
  'Groovy': groovyIcon,
  'Nim': nimIcon,
};

export const OS_ICONS: Record<'windows' | 'macos' | 'linux' | 'android' | 'ios', string> = {
  windows: windows11Icon,
  macos: appleIcon,
  linux: linuxIcon,
  android: androidIcon,
  ios: appleIcon,
};
