import RoleSelectorBody from './RoleSelectorBody';

export default function RoleSelector() {
    return (
        <div data-role-selector className="w-80 bg-gradient-to-b from-gray-900 to-black border-r border-gray-700/50 flex flex-col h-full">
            {/* Header */}
            <div className="p-6 border-b border-gray-700/50">
                <h2 className="text-white font-bold text-xl">Role selector</h2>
            </div>

            <RoleSelectorBody />
        </div>
    );
}
