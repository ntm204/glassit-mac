"""Build an offline VSIX; generate all gallery metadata from package.json."""
from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED
from xml.etree import ElementTree as ET

root = Path(__file__).resolve().parents[1]
p = json.loads((root / 'package.json').read_text())
out = root / 'dist' / f"{p['name']}-{p['version']}.vsix"
out.parent.mkdir(exist_ok=True)
ns = 'http://schemas.microsoft.com/developer/vsx-schema/2011'
ET.register_namespace('', ns)
def child(parent, tag, text=None, **attrs):
    el = ET.SubElement(parent, '{'+ns+'}'+tag, attrs)
    el.text = text
    return el
manifest = ET.Element('{'+ns+'}PackageManifest', {'Version':'2.0.0'})
meta = child(manifest, 'Metadata')
child(meta, 'Identity', Language='en-US', Id=p['name'], Version=p['version'], Publisher=p['publisher'])
child(meta, 'DisplayName', p['displayName'])
child(meta, 'Description', p['description'], **{'{http://www.w3.org/XML/1998/namespace}space':'preserve'})
child(meta, 'Tags', ','.join(p.get('keywords',[])))
child(meta, 'Categories', ','.join(p['categories']))
child(meta, 'GalleryFlags', 'Public Preview' if p.get('preview') else 'Public')
properties = child(meta, 'Properties')
values = {
 'Microsoft.VisualStudio.Code.Engine':p['engines']['vscode'],
 'Microsoft.VisualStudio.Code.ExtensionKind':','.join(p['extensionKind']),
 'Microsoft.VisualStudio.Code.ExecutesCode':'true',
 'Microsoft.VisualStudio.Code.ExtensionDependencies':'',
 'Microsoft.VisualStudio.Code.ExtensionPack':'',
 'Microsoft.VisualStudio.Services.Branding.Color':p['galleryBanner']['color'],
 'Microsoft.VisualStudio.Services.Branding.Theme':p['galleryBanner']['theme'],
}
for key,value in values.items(): child(properties,'Property',Id=key,Value=value)
child(meta,'License','extension/LICENSE')
child(meta,'Icon','extension/'+p['icon'])
child(child(manifest,'Installation'),'InstallationTarget',Id='Microsoft.VisualStudio.Code')
child(manifest,'Dependencies')
assets = child(manifest,'Assets')
for kind, file in [
 ('Microsoft.VisualStudio.Code.Manifest','package.json'),
 ('Microsoft.VisualStudio.Services.Content.Details','README.md'),
 ('Microsoft.VisualStudio.Services.Content.Changelog','CHANGELOG.md'),
 ('Microsoft.VisualStudio.Services.Content.License','LICENSE'),
 ('Microsoft.VisualStudio.Services.Content.PreviewImage','assets/preview.png'),
 ('Microsoft.VisualStudio.Services.Icons.Default',p['icon']),
]: child(assets,'Asset',Type=kind,Path='extension/'+file,Addressable='true')
ct_ns='http://schemas.openxmlformats.org/package/2006/content-types'
types=ET.Element('Types',{'xmlns':ct_ns})
for ext,mime in [('json','application/json'),('cjs','application/javascript'),('md','text/markdown'),('vsixmanifest','text/xml'),('png','image/png')]:
 ET.SubElement(types,'Default',{'Extension':ext,'ContentType':mime})
ET.SubElement(types,'Override',{'PartName':'/extension/LICENSE','ContentType':'text/plain'})
files=['package.json','README.md','CHANGELOG.md','LICENSE',p['icon'],'assets/preview.png','scripts/restore.cjs','scripts/uninstall.cjs']
files += [str(f.relative_to(root)) for f in sorted((root/'src').glob('*.cjs'))]
with ZipFile(out,'w',ZIP_DEFLATED) as z:
 z.writestr('[Content_Types].xml',ET.tostring(types,encoding='utf-8',xml_declaration=True))
 z.writestr('extension.vsixmanifest',ET.tostring(manifest,encoding='utf-8',xml_declaration=True))
 for file in files:z.write(root/file,'extension/'+file)
with ZipFile(out) as z:
 assert z.testzip() is None
 m=ET.fromstring(z.read('extension.vsixmanifest'))
 ident=m.find('{'+ns+'}Metadata/{'+ns+'}Identity')
 assert ident.attrib['Publisher']==p['publisher']
 assert ident.attrib['Version']==p['version']
 for asset in m.find('{'+ns+'}Assets'):
  assert asset.attrib['Path'] in z.namelist(), asset.attrib['Path']
print(out)
